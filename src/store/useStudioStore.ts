import type { User } from '@supabase/supabase-js';
import { create } from 'zustand';
import {
  BUILTIN_ACTIONS,
  BUILTIN_EXPRESSIONS,
  BUILTIN_POSES,
  createBuiltInAssets,
  createDefaultStarterCharacters,
} from '@/src/services/asset-manager/assetManager';
import { IndexedDbService } from '@/src/services/storage/indexedDbService';
import {
  getSupabaseClient,
  getSupabaseConfigStatus,
} from '@/src/services/storage/supabaseClient';
import {
  SupabaseSyncService,
  type SyncSummary,
} from '@/src/services/storage/supabaseSyncService';
import {
  createEmptyTracks,
  rebuildProjectTimelineFromScenes,
} from '@/src/engines/scene-composer/sceneComposer';
import {
  PROJECT_SCHEMA_VERSION,
  type ActionDef,
  type AspectRatioPreset,
  type AssetRecord,
  type CharacterProfile,
  type ExpressionDef,
  type MovieType,
  type PoseDef,
  type ProjectData,
  type SaveStatus,
  type SceneData,
  type SceneObjectInstance,
  type SidebarModuleId,
  type StudioMode,
  type TimelineClip,
  type TimelineTrack,
} from '@/src/types/studio';

function createDefaultProject(name = 'Phim Hoạt Hình Mới'): ProjectData {
  const now = Date.now();
  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    movieType: '2d',
    genre: 'Truyện cổ tích',
    aspectRatio: '16:9',
    width: 1920,
    height: 1080,
    fps: 30,
    scriptRaw:
      'Cảnh 1: Phòng ngủ ấm áp\nMột cậu bé tên An bước vào phòng, nhìn thấy hộp quà trên bàn, ngạc nhiên, tiến lại gần và mở hộp quà.\nAn: "Ồ! Món quà này thật bất ngờ quá!"',
    scenes: [],
    tracks: createEmptyTracks(),
    characterIds: ['char-boy-an'],
    createdAt: now,
    updatedAt: now,
    lowPerformanceMode: false,
  };
}

interface StudioState {
  initialized: boolean;
  studioMode: StudioMode;
  activeModule: SidebarModuleId;
  saveStatus: SaveStatus;
  lastError: string | null;

  projects: ProjectData[];
  activeProject: ProjectData;
  assets: AssetRecord[];
  characters: CharacterProfile[];
  expressions: ExpressionDef[];
  poses: PoseDef[];
  actions: ActionDef[];

  selectedSceneId: string | null;
  selectedObjectId: string | null;
  selectedClipId: string | null;

  isPlaying: boolean;
  playheadTime: number;
  timelineZoom: number;
  timelineSnap: boolean;
  showGridSnap: boolean;
  clipboardClip: TimelineClip | null;

  undoStack: ProjectData[];
  redoStack: ProjectData[];

  // Optional Supabase Cloud Sync state
  supabaseConfigured: boolean;
  supabaseConfigError: string | null;
  supabaseUser: User | null;
  supabaseSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  supabaseLastSyncAt: number;
  supabaseMessage: string | null;
  supabaseError: string | null;

  // Actions
  initStudio: () => Promise<void>;
  setStudioMode: (mode: StudioMode) => void;
  setActiveModule: (mod: SidebarModuleId) => void;
  setShowGridSnap: (v: boolean) => void;
  setTimelineZoom: (z: number) => void;
  setTimelineSnap: (s: boolean) => void;

  // Project CRUD
  createProject: (opts: {
    name: string;
    movieType: MovieType;
    genre: string;
    aspectRatio: AspectRatioPreset;
    width?: number;
    height?: number;
    scriptRaw?: string;
    characterIds?: string[];
  }) => Promise<ProjectData>;
  openProject: (id: string) => Promise<void>;
  renameProject: (id: string, name: string) => Promise<void>;
  duplicateProject: (id: string) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  updateActiveProject: (updater: (p: ProjectData) => ProjectData, recordHistory?: boolean) => void;
  saveNow: () => Promise<void>;

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Scenes & Objects
  selectScene: (sceneId: string | null) => void;
  selectObject: (objectId: string | null) => void;
  addScene: (scene: SceneData) => void;
  updateScene: (sceneId: string, updater: (s: SceneData) => SceneData) => void;
  deleteScene: (sceneId: string) => void;
  duplicateScene: (sceneId: string) => void;
  reorderScenes: (fromIndex: number, toIndex: number) => void;
  updateSceneObject: (
    sceneId: string,
    objectId: string,
    updater: (obj: SceneObjectInstance) => SceneObjectInstance,
  ) => void;
  addObjectToScene: (sceneId: string, obj: SceneObjectInstance) => void;
  deleteObjectFromScene: (sceneId: string, objectId: string) => void;

  // Timeline & Playback
  setIsPlaying: (playing: boolean) => void;
  setPlayheadTime: (t: number) => void;
  selectClip: (clipId: string | null) => void;
  updateTracks: (updater: (tracks: TimelineTrack[]) => TimelineTrack[]) => void;
  syncTimelineFromScenes: () => void;
  copyClip: (clip: TimelineClip) => void;
  pasteClip: (trackId: string, time: number) => void;

  // Library Assets & Characters
  addAsset: (asset: AssetRecord) => Promise<void>;
  removeAsset: (assetId: string) => Promise<void>;
  saveCharacter: (char: CharacterProfile) => Promise<void>;
  deleteCharacter: (charId: string) => Promise<void>;
  addExpression: (expr: ExpressionDef) => void;
  addAction: (act: ActionDef) => void;

  // Optional Supabase Cloud Sync actions
  clearSupabaseNotice: () => void;
  signInSupabase: (email: string, password: string) => Promise<void>;
  signUpSupabase: (email: string, password: string) => Promise<void>;
  signOutSupabase: () => Promise<void>;
  syncWithSupabase: (options?: {
    includeAssetBlobs?: boolean;
    forceFull?: boolean;
  }) => Promise<SyncSummary | null>;
  pushActiveProjectToSupabase: () => Promise<boolean>;
  pullFromSupabase: (options?: {
    includeAssetBlobs?: boolean;
    forceFull?: boolean;
  }) => Promise<SyncSummary | null>;
}

let autosaveTimer: number | null = null;
let supabaseAuthUnsub: (() => void) | null = null;

function formatSyncSummary(summary: SyncSummary, mode: 'both' | 'pull'): string {
  const skippedPart =
    summary.skippedAssets > 0
      ? ` (bỏ qua ${summary.skippedAssets} tệp video/>25MB)`
      : '';
  if (mode === 'pull') {
    return `Đã kéo từ Supabase: ${summary.pulledProjects} dự án, ${summary.pulledCharacters} nhân vật, ${summary.pulledAssets} tài nguyên.`;
  }
  return `Đã đồng bộ Supabase: đẩy ${summary.pushedProjects} dự án/${summary.pushedCharacters} nhân vật/${summary.pushedAssets} tài nguyên · kéo ${summary.pulledProjects} dự án/${summary.pulledCharacters} nhân vật/${summary.pulledAssets} tài nguyên${skippedPart}.`;
}

export const useStudioStore = create<StudioState>((set, get) => {
  const scheduleAutosave = (project: ProjectData) => {
    set({ saveStatus: 'saving' });
    if (autosaveTimer) window.clearTimeout(autosaveTimer);
    autosaveTimer = window.setTimeout(async () => {
      try {
        await IndexedDbService.saveProject(project);
        set((st) => ({
          saveStatus: 'saved',
          projects: st.projects.some((p) => p.id === project.id)
            ? st.projects.map((p) => (p.id === project.id ? project : p))
            : [project, ...st.projects],
        }));
      } catch (err) {
        set({
          saveStatus: 'error',
          lastError: err instanceof Error ? err.message : 'Lỗi lưu IndexedDB',
        });
      }
    }, 350);
  };

  return {
    initialized: false,
    studioMode: 'easy',
    activeModule: 'dashboard',
    saveStatus: 'idle',
    lastError: null,

    projects: [],
    activeProject: createDefaultProject(),
    assets: createBuiltInAssets(),
    characters: createDefaultStarterCharacters(),
    expressions: BUILTIN_EXPRESSIONS,
    poses: BUILTIN_POSES,
    actions: BUILTIN_ACTIONS,

    selectedSceneId: null,
    selectedObjectId: null,
    selectedClipId: null,

    isPlaying: false,
    playheadTime: 0,
    timelineZoom: 48, // pixels per second
    timelineSnap: true,
    showGridSnap: false,
    clipboardClip: null,

    undoStack: [],
    redoStack: [],

    supabaseConfigured: false,
    supabaseConfigError: null,
    supabaseUser: null,
    supabaseSyncStatus: 'idle',
    supabaseLastSyncAt: 0,
    supabaseMessage: null,
    supabaseError: null,

    async initStudio() {
      if (get().initialized) return;
      const supaStatus = getSupabaseConfigStatus();
      set({
        supabaseConfigured: supaStatus.configured,
        supabaseConfigError: supaStatus.error,
      });

      try {
        const [savedProjects, savedAssets, savedChars, savedMode] = await Promise.all([
          IndexedDbService.listProjects(),
          IndexedDbService.listAssets(),
          IndexedDbService.listCharacters(),
          IndexedDbService.getSetting<StudioMode>('studioMode', 'easy'),
        ]);

        const builtInAssets = createBuiltInAssets();
        const mergedAssets = [
          ...builtInAssets,
          ...savedAssets.filter((a) => !builtInAssets.some((b) => b.id === a.id)),
        ];

        const starterChars = createDefaultStarterCharacters();
        let mergedChars = savedChars;
        if (savedChars.length === 0) {
          mergedChars = starterChars;
          for (const c of starterChars) {
            await IndexedDbService.saveCharacter(c);
          }
        }

        let projects = savedProjects;
        let activeProject: ProjectData;
        if (projects.length === 0) {
          activeProject = createDefaultProject('Câu chuyện Món Quà Bất Ngờ');
          await IndexedDbService.saveProject(activeProject);
          projects = [activeProject];
        } else {
          activeProject = projects[0];
        }

        set({
          initialized: true,
          studioMode: savedMode,
          projects,
          activeProject,
          assets: mergedAssets,
          characters: mergedChars,
          selectedSceneId: activeProject.scenes[0]?.id || null,
          saveStatus: 'saved',
        });

        // Non-blocking optional Supabase session check
        if (supaStatus.configured) {
          const client = getSupabaseClient();
          if (client && !supabaseAuthUnsub) {
            const { data } = client.auth.onAuthStateChange((_event, session) => {
              const nextUser = session?.user ?? null;
              set({ supabaseUser: nextUser });
              if (nextUser) {
                void SupabaseSyncService.getLastSyncAt(nextUser.id).then((ts) => {
                  set({ supabaseLastSyncAt: ts });
                });
              } else {
                set({ supabaseLastSyncAt: 0, supabaseSyncStatus: 'idle' });
              }
            });
            supabaseAuthUnsub = () => data.subscription.unsubscribe();
          }

          void SupabaseSyncService.getCurrentUser().then(async (user) => {
            if (!user) return;
            const lastSyncAt = await SupabaseSyncService.getLastSyncAt(user.id);
            set({ supabaseUser: user, supabaseLastSyncAt: lastSyncAt });
          });
        }
      } catch (err) {
        set({
          initialized: true,
          saveStatus: 'error',
          lastError: err instanceof Error ? err.message : 'Không thể khởi tạo IndexedDB',
        });
      }
    },

    setStudioMode(mode) {
      set({ studioMode: mode });
      void IndexedDbService.setSetting('studioMode', mode);
    },

    setActiveModule(mod) {
      set({ activeModule: mod });
    },

    setShowGridSnap(v) {
      set({ showGridSnap: v });
    },

    setTimelineZoom(z) {
      set({ timelineZoom: Math.max(20, Math.min(160, z)) });
    },

    setTimelineSnap(s) {
      set({ timelineSnap: s });
    },

    async createProject(opts) {
      const dims =
        opts.aspectRatio === '9:16'
          ? { w: 1080, h: 1920 }
          : opts.aspectRatio === '1:1'
            ? { w: 1080, h: 1080 }
            : opts.aspectRatio === 'custom'
              ? { w: opts.width || 1920, h: opts.height || 1080 }
              : { w: 1920, h: 1080 };

      const now = Date.now();
      const proj: ProjectData = {
        schemaVersion: PROJECT_SCHEMA_VERSION,
        id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
        name: opts.name.trim() || 'Dự án mới',
        movieType: opts.movieType,
        genre: opts.genre || 'Tự chọn',
        aspectRatio: opts.aspectRatio,
        width: dims.w,
        height: dims.h,
        fps: 30,
        scriptRaw: opts.scriptRaw ?? '',
        scenes: [],
        tracks: createEmptyTracks(),
        characterIds: opts.characterIds ?? [],
        createdAt: now,
        updatedAt: now,
        lowPerformanceMode: false,
      };
      await IndexedDbService.saveProject(proj);
      set((st) => ({
        projects: [proj, ...st.projects],
        activeProject: proj,
        selectedSceneId: null,
        selectedObjectId: null,
        playheadTime: 0,
        isPlaying: false,
        undoStack: [],
        redoStack: [],
        saveStatus: 'saved',
      }));
      return proj;
    },

    async openProject(id) {
      const proj = await IndexedDbService.getProject(id);
      if (!proj) return;
      set({
        activeProject: proj,
        selectedSceneId: proj.scenes[0]?.id || null,
        selectedObjectId: null,
        playheadTime: 0,
        isPlaying: false,
        undoStack: [],
        redoStack: [],
        saveStatus: 'saved',
      });
    },

    async renameProject(id, name) {
      const clean = name.trim();
      if (!clean) return;
      const target = get().projects.find((p) => p.id === id);
      if (!target) return;
      const updated = { ...target, name: clean, updatedAt: Date.now() };
      await IndexedDbService.saveProject(updated);
      set((st) => ({
        projects: st.projects.map((p) => (p.id === id ? updated : p)),
        activeProject: st.activeProject.id === id ? updated : st.activeProject,
      }));
    },

    async duplicateProject(id) {
      const target = get().projects.find((p) => p.id === id);
      if (!target) return;
      const now = Date.now();
      const copy: ProjectData = {
        ...JSON.parse(JSON.stringify(target)),
        id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
        name: `${target.name} (Bản sao)`,
        createdAt: now,
        updatedAt: now,
      };
      await IndexedDbService.saveProject(copy);
      set((st) => ({
        projects: [copy, ...st.projects],
      }));
    },

    async deleteProject(id) {
      await IndexedDbService.deleteProject(id);
      set((st) => {
        const remaining = st.projects.filter((p) => p.id !== id);
        let nextActive = st.activeProject;
        if (st.activeProject.id === id) {
          nextActive = remaining[0] || createDefaultProject();
          if (remaining.length === 0) {
            void IndexedDbService.saveProject(nextActive);
          }
        }
        return {
          projects: remaining.length > 0 ? remaining : [nextActive],
          activeProject: nextActive,
          selectedSceneId: nextActive.scenes[0]?.id || null,
        };
      });
    },

    updateActiveProject(updater, recordHistory = true) {
      const current = get().activeProject;
      const next = { ...updater(current), updatedAt: Date.now() };
      set((st) => ({
        activeProject: next,
        undoStack: recordHistory ? [...st.undoStack.slice(-24), current] : st.undoStack,
        redoStack: recordHistory ? [] : st.redoStack,
      }));
      scheduleAutosave(next);
    },

    async saveNow() {
      const proj = get().activeProject;
      set({ saveStatus: 'saving' });
      try {
        await IndexedDbService.saveProject(proj);
        set((st) => ({
          saveStatus: 'saved',
          projects: st.projects.some((p) => p.id === proj.id)
            ? st.projects.map((p) => (p.id === proj.id ? proj : p))
            : [proj, ...st.projects],
        }));
      } catch (err) {
        set({
          saveStatus: 'error',
          lastError: err instanceof Error ? err.message : 'Save failed',
        });
      }
    },

    undo() {
      const st = get();
      if (st.undoStack.length === 0) return;
      const previous = st.undoStack[st.undoStack.length - 1];
      set({
        activeProject: previous,
        undoStack: st.undoStack.slice(0, -1),
        redoStack: [...st.redoStack, st.activeProject],
      });
      scheduleAutosave(previous);
    },

    redo() {
      const st = get();
      if (st.redoStack.length === 0) return;
      const next = st.redoStack[st.redoStack.length - 1];
      set({
        activeProject: next,
        redoStack: st.redoStack.slice(0, -1),
        undoStack: [...st.undoStack, st.activeProject],
      });
      scheduleAutosave(next);
    },

    selectScene(sceneId) {
      set({ selectedSceneId: sceneId, selectedObjectId: null });
    },

    selectObject(objectId) {
      set({ selectedObjectId: objectId });
    },

    addScene(scene) {
      get().updateActiveProject((p) => {
        const scenes = [...p.scenes, { ...scene, order: p.scenes.length + 1 }];
        const tracks = rebuildProjectTimelineFromScenes(scenes, p.tracks);
        return { ...p, scenes, tracks };
      });
      set({ selectedSceneId: scene.id });
    },

    updateScene(sceneId, updater) {
      get().updateActiveProject((p) => {
        const scenes = p.scenes.map((s) => (s.id === sceneId ? updater(s) : s));
        const tracks = rebuildProjectTimelineFromScenes(scenes, p.tracks);
        return { ...p, scenes, tracks };
      });
    },

    deleteScene(sceneId) {
      get().updateActiveProject((p) => {
        const scenes = p.scenes
          .filter((s) => s.id !== sceneId)
          .map((s, i) => ({ ...s, order: i + 1 }));
        const tracks = rebuildProjectTimelineFromScenes(scenes, p.tracks);
        return { ...p, scenes, tracks };
      });
      const st = get();
      if (st.selectedSceneId === sceneId) {
        set({ selectedSceneId: st.activeProject.scenes[0]?.id || null, selectedObjectId: null });
      }
    },

    duplicateScene(sceneId) {
      const target = get().activeProject.scenes.find((s) => s.id === sceneId);
      if (!target) return;
      const clone: SceneData = {
        ...JSON.parse(JSON.stringify(target)),
        id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: `${target.name} (Bản sao)`,
      };
      get().addScene(clone);
    },

    reorderScenes(fromIndex, toIndex) {
      get().updateActiveProject((p) => {
        const arr = [...p.scenes];
        const [moved] = arr.splice(fromIndex, 1);
        if (!moved) return p;
        arr.splice(toIndex, 0, moved);
        const scenes = arr.map((s, idx) => ({ ...s, order: idx + 1 }));
        const tracks = rebuildProjectTimelineFromScenes(scenes, p.tracks);
        return { ...p, scenes, tracks };
      });
    },

    updateSceneObject(sceneId, objectId, updater) {
      get().updateScene(sceneId, (s) => ({
        ...s,
        objects: s.objects.map((o) => (o.id === objectId ? updater(o) : o)),
      }));
    },

    addObjectToScene(sceneId, obj) {
      get().updateScene(sceneId, (s) => ({
        ...s,
        objects: [...s.objects, obj],
      }));
      set({ selectedObjectId: obj.id });
    },

    deleteObjectFromScene(sceneId, objectId) {
      get().updateScene(sceneId, (s) => ({
        ...s,
        objects: s.objects.filter((o) => o.id !== objectId),
      }));
      if (get().selectedObjectId === objectId) {
        set({ selectedObjectId: null });
      }
    },

    setIsPlaying(playing) {
      set({ isPlaying: playing });
    },

    setPlayheadTime(t) {
      set({ playheadTime: Math.max(0, t) });
    },

    selectClip(clipId) {
      set({ selectedClipId: clipId });
    },

    updateTracks(updater) {
      get().updateActiveProject((p) => ({
        ...p,
        tracks: updater(p.tracks),
      }));
    },

    syncTimelineFromScenes() {
      get().updateActiveProject((p) => ({
        ...p,
        tracks: rebuildProjectTimelineFromScenes(p.scenes, p.tracks),
      }));
    },

    copyClip(clip) {
      set({ clipboardClip: JSON.parse(JSON.stringify(clip)) });
    },

    pasteClip(trackId, time) {
      const clip = get().clipboardClip;
      if (!clip) return;
      const newClip: TimelineClip = {
        ...JSON.parse(JSON.stringify(clip)),
        id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        trackId,
        startTime: Math.max(0, Number(time.toFixed(2))),
      };
      get().updateTracks((tracks) =>
        tracks.map((t) => (t.id === trackId ? { ...t, clips: [...t.clips, newClip] } : t)),
      );
    },

    async addAsset(asset) {
      await IndexedDbService.saveAsset(asset);
      set((st) => ({
        assets: [asset, ...st.assets.filter((a) => a.id !== asset.id)],
      }));
    },

    async removeAsset(assetId) {
      await IndexedDbService.deleteAsset(assetId);
      set((st) => ({
        assets: st.assets.filter((a) => a.id !== assetId),
      }));
    },

    async saveCharacter(char) {
      await IndexedDbService.saveCharacter(char);
      set((st) => {
        const exists = st.characters.some((c) => c.id === char.id);
        return {
          characters: exists
            ? st.characters.map((c) => (c.id === char.id ? char : c))
            : [char, ...st.characters],
        };
      });
    },

    async deleteCharacter(charId) {
      await IndexedDbService.deleteCharacter(charId);
      set((st) => ({
        characters: st.characters.filter((c) => c.id !== charId),
      }));
    },

    addExpression(expr) {
      set((st) => ({
        expressions: [...st.expressions.filter((e) => e.id !== expr.id), expr],
      }));
    },

    addAction(act) {
      set((st) => ({
        actions: [...st.actions.filter((a) => a.id !== act.id), act],
      }));
    },

    clearSupabaseNotice() {
      set({ supabaseMessage: null, supabaseError: null });
    },

    async signInSupabase(email, password) {
      set({ supabaseError: null, supabaseMessage: null, supabaseSyncStatus: 'idle' });
      try {
        const user = await SupabaseSyncService.signIn(email, password);
        const lastSyncAt = await SupabaseSyncService.getLastSyncAt(user.id);
        set({
          supabaseUser: user,
          supabaseLastSyncAt: lastSyncAt,
          supabaseMessage: `Đã đăng nhập Supabase (${user.email || user.id}).`,
        });
      } catch (err) {
        set({
          supabaseError: err instanceof Error ? err.message : 'Không thể đăng nhập Supabase.',
        });
      }
    },

    async signUpSupabase(email, password) {
      set({ supabaseError: null, supabaseMessage: null, supabaseSyncStatus: 'idle' });
      try {
        const res = await SupabaseSyncService.signUp(email, password);
        if (res.needsConfirmation) {
          set({
            supabaseMessage:
              'Đã gửi email xác nhận tài khoản. Hãy mở hộp thư xác nhận rồi quay lại đăng nhập.',
          });
        } else if (res.user) {
          set({
            supabaseUser: res.user,
            supabaseLastSyncAt: 0,
            supabaseMessage: `Đã tạo và đăng nhập tài khoản ${res.user.email || ''}.`,
          });
        } else {
          set({
            supabaseMessage: 'Đã gửi yêu cầu tạo tài khoản Supabase.',
          });
        }
      } catch (err) {
        set({
          supabaseError: err instanceof Error ? err.message : 'Không thể tạo tài khoản Supabase.',
        });
      }
    },

    async signOutSupabase() {
      set({ supabaseError: null, supabaseMessage: null });
      try {
        await SupabaseSyncService.signOut();
        set({
          supabaseUser: null,
          supabaseLastSyncAt: 0,
          supabaseSyncStatus: 'idle',
          supabaseMessage: 'Đã đăng xuất khỏi Supabase. Ứng dụng tiếp tục lưu cục bộ trên IndexedDB.',
        });
      } catch (err) {
        set({
          supabaseError: err instanceof Error ? err.message : 'Lỗi đăng xuất Supabase.',
        });
      }
    },

    async syncWithSupabase(options) {
      const user = get().supabaseUser;
      if (!user) {
        set({ supabaseError: 'Bạn cần đăng nhập Supabase trước khi đồng bộ.' });
        return null;
      }

      set({
        supabaseSyncStatus: 'syncing',
        supabaseError: null,
        supabaseMessage: null,
      });

      try {
        // Ensure any debounced edits in active project are persisted locally before sync
        await get().saveNow();

        const summary = await SupabaseSyncService.syncIncremental(user.id, {
          mode: 'both',
          includeAssetBlobs: options?.includeAssetBlobs ?? true,
          forceFull: options?.forceFull ?? false,
        });

        const [savedProjects, savedAssets, savedChars] = await Promise.all([
          IndexedDbService.listProjects(),
          IndexedDbService.listAssets(),
          IndexedDbService.listCharacters(),
        ]);

        const builtInAssets = createBuiltInAssets();
        const mergedAssets = [
          ...builtInAssets,
          ...savedAssets.filter((a) => !builtInAssets.some((b) => b.id === a.id)),
        ];
        const prevActiveId = get().activeProject.id;
        const nextActive =
          savedProjects.find((p) => p.id === prevActiveId) ||
          savedProjects[0] ||
          get().activeProject;

        set({
          projects: savedProjects.length > 0 ? savedProjects : [nextActive],
          activeProject: nextActive,
          selectedSceneId: nextActive.scenes.some((s) => s.id === get().selectedSceneId)
            ? get().selectedSceneId
            : nextActive.scenes[0]?.id || null,
          assets: mergedAssets,
          characters: savedChars.length > 0 ? savedChars : get().characters,
          supabaseSyncStatus: 'synced',
          supabaseLastSyncAt: summary.syncedAt,
          supabaseMessage: formatSyncSummary(summary, 'both'),
        });
        return summary;
      } catch (err) {
        set({
          supabaseSyncStatus: 'error',
          supabaseError: err instanceof Error ? err.message : 'Lỗi đồng bộ Supabase.',
        });
        return null;
      }
    },

    async pushActiveProjectToSupabase() {
      const user = get().supabaseUser;
      if (!user) {
        set({ supabaseError: 'Bạn cần đăng nhập Supabase trước khi đẩy dự án.' });
        return false;
      }

      set({
        supabaseSyncStatus: 'syncing',
        supabaseError: null,
        supabaseMessage: null,
      });

      try {
        await get().saveNow();
        const active = get().activeProject;
        await SupabaseSyncService.pushSingleProject(active, user.id);
        set({
          supabaseSyncStatus: 'synced',
          supabaseMessage: `Đã đẩy dự án "${active.name}" lên Supabase.`,
        });
        return true;
      } catch (err) {
        set({
          supabaseSyncStatus: 'error',
          supabaseError: err instanceof Error ? err.message : 'Lỗi đẩy dự án lên Supabase.',
        });
        return false;
      }
    },

    async pullFromSupabase(options) {
      const user = get().supabaseUser;
      if (!user) {
        set({ supabaseError: 'Bạn cần đăng nhập Supabase trước khi kéo dữ liệu.' });
        return null;
      }

      set({
        supabaseSyncStatus: 'syncing',
        supabaseError: null,
        supabaseMessage: null,
      });

      try {
        const summary = await SupabaseSyncService.syncIncremental(user.id, {
          mode: 'pull',
          includeAssetBlobs: options?.includeAssetBlobs ?? true,
          forceFull: options?.forceFull ?? false,
        });

        const [savedProjects, savedAssets, savedChars] = await Promise.all([
          IndexedDbService.listProjects(),
          IndexedDbService.listAssets(),
          IndexedDbService.listCharacters(),
        ]);

        const builtInAssets = createBuiltInAssets();
        const mergedAssets = [
          ...builtInAssets,
          ...savedAssets.filter((a) => !builtInAssets.some((b) => b.id === a.id)),
        ];
        const prevActiveId = get().activeProject.id;
        const nextActive =
          savedProjects.find((p) => p.id === prevActiveId) ||
          savedProjects[0] ||
          get().activeProject;

        set({
          projects: savedProjects.length > 0 ? savedProjects : [nextActive],
          activeProject: nextActive,
          selectedSceneId: nextActive.scenes.some((s) => s.id === get().selectedSceneId)
            ? get().selectedSceneId
            : nextActive.scenes[0]?.id || null,
          assets: mergedAssets,
          characters: savedChars.length > 0 ? savedChars : get().characters,
          supabaseSyncStatus: 'synced',
          supabaseLastSyncAt: summary.syncedAt,
          supabaseMessage: formatSyncSummary(summary, 'pull'),
        });
        return summary;
      } catch (err) {
        set({
          supabaseSyncStatus: 'error',
          supabaseError: err instanceof Error ? err.message : 'Lỗi kéo dữ liệu từ Supabase.',
        });
        return null;
      }
    },
  };
});
