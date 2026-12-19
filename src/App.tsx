import React, { useEffect, useState } from 'react';
import {
  Activity,
  Box,
  Clapperboard,
  Film,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Menu,
  Music,
  Package,
  PlusCircle,
  Save,
  ScrollText,
  Settings,
  Smile,
  SlidersHorizontal,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { AudioStudioView } from '@/src/modules/audio-studio/AudioStudioView';
import { AutomaticSceneCreatorView } from '@/src/modules/automatic-scene-creator/AutomaticSceneCreatorView';
import { BackgroundAssetStudioView } from '@/src/modules/background-studio/BackgroundAssetStudioView';
import { CharacterStudioView } from '@/src/modules/character-studio/CharacterStudioView';
import { DashboardView } from '@/src/modules/dashboard/DashboardView';
import { ExpressionLibraryView } from '@/src/modules/expression-library/ExpressionLibraryView';
import { MovieCreatorView } from '@/src/modules/movie-creator/MovieCreatorView';
import { PoseActionLibraryView } from '@/src/modules/pose-action-library/PoseActionLibraryView';
import { ProjectsView } from '@/src/modules/project-manager/ProjectsView';
import { SceneEditorView } from '@/src/modules/scene-editor/SceneEditorView';
import { ScriptStudioView } from '@/src/modules/script-studio/ScriptStudioView';
import { SettingsView } from '@/src/modules/settings/SettingsView';
import { TimelineEditorView } from '@/src/modules/timeline-editor/TimelineEditorView';
import { VideoExportView } from '@/src/modules/video-export/VideoExportView';
import { useStudioStore } from '@/src/store/useStudioStore';
import type { SidebarModuleId } from '@/src/types/studio';

interface NavItem {
  id: SidebarModuleId;
  label: string;
  icon: React.FC<{ className?: string }>;
  easyVisible?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, easyVisible: true },
  { id: 'projects', label: 'My Projects', icon: FolderKanban, easyVisible: true },
  { id: 'movie-creator', label: 'Movie Creator', icon: PlusCircle, easyVisible: true },
  { id: 'script-studio', label: 'Script Studio', icon: ScrollText, easyVisible: true },
  { id: 'character-studio', label: 'Character Studio', icon: Users, easyVisible: true },
  { id: 'expression-library', label: 'Expression Library', icon: Smile, easyVisible: false },
  { id: 'pose-action-library', label: 'Pose & Action Library', icon: Activity, easyVisible: false },
  { id: 'background-studio', label: 'Background Studio', icon: ImageIcon, easyVisible: true },
  { id: 'asset-library', label: 'Asset Library', icon: Package, easyVisible: false },
  { id: 'scene-creator', label: 'Scene Creator', icon: Wand2, easyVisible: true },
  { id: 'animation-2d', label: '2D Animation', icon: Clapperboard, easyVisible: true },
  { id: 'animation-3d', label: '3D Animation', icon: Box, easyVisible: false },
  { id: 'hybrid-studio', label: 'Hybrid Studio', icon: Layers, easyVisible: false },
  { id: 'timeline-editor', label: 'Timeline Editor', icon: SlidersHorizontal, easyVisible: true },
  { id: 'audio-studio', label: 'Audio Studio', icon: Music, easyVisible: true },
  { id: 'video-export', label: 'Video Export', icon: Video, easyVisible: true },
  { id: 'settings', label: 'Settings', icon: Settings, easyVisible: true },
];

export default function App() {
  const {
    initialized,
    initStudio,
    studioMode,
    setStudioMode,
    activeModule,
    setActiveModule,
    activeProject,
    saveStatus,
    saveNow,
    supabaseUser,
    supabaseSyncStatus,
  } = useStudioStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    void initStudio();
  }, [initStudio]);

  const visibleNavItems =
    studioMode === 'easy'
      ? NAV_ITEMS.filter((i) => i.easyVisible)
      : NAV_ITEMS;

  const renderWorkspace = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardView />;
      case 'projects':
        return <ProjectsView />;
      case 'movie-creator':
        return <MovieCreatorView />;
      case 'script-studio':
        return <ScriptStudioView />;
      case 'character-studio':
        return <CharacterStudioView />;
      case 'expression-library':
        return <ExpressionLibraryView />;
      case 'pose-action-library':
        return <PoseActionLibraryView />;
      case 'background-studio':
        return <BackgroundAssetStudioView initialFilter="background" />;
      case 'asset-library':
        return <BackgroundAssetStudioView initialFilter="all" />;
      case 'scene-creator':
        return <AutomaticSceneCreatorView />;
      case 'animation-2d':
        return <SceneEditorView modeFilter="2d" />;
      case 'animation-3d':
        return <SceneEditorView modeFilter="3d" />;
      case 'hybrid-studio':
        return <SceneEditorView modeFilter="hybrid" />;
      case 'timeline-editor':
        return <TimelineEditorView />;
      case 'audio-studio':
        return <AudioStudioView />;
      case 'video-export':
        return <VideoExportView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0d12] text-slate-100">
      {/* Clean Top Bar (3 zones) */}
      <header className="h-14 border-b border-slate-800 bg-[#10141e] px-4 lg:px-6 flex items-center justify-between gap-6 shrink-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-md text-slate-300 hover:bg-slate-800"
            aria-label="Mở menu điều hướng"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('dashboard')}
            className="flex items-center gap-2 text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <Film className="w-5 h-5 text-amber-400" />
            <span>ANIMATION STUDIO</span>
          </button>
        </div>

        {/* Center active project & save state */}
        <div className="hidden md:flex items-center gap-3 text-xs text-slate-400 truncate">
          <span className="font-medium text-slate-200 truncate max-w-[220px]">
            {activeProject.name}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono uppercase">{activeProject.movieType}</span>
          <span aria-hidden="true">·</span>
          <span
            className={
              saveStatus === 'error'
                ? 'text-rose-400'
                : saveStatus === 'saving'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            }
          >
            {saveStatus === 'saving'
              ? 'Đang lưu...'
              : saveStatus === 'error'
                ? 'Lỗi lưu'
                : 'Đã lưu IndexedDB'}
          </span>
          {supabaseUser && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={
                  supabaseSyncStatus === 'error'
                    ? 'text-rose-400'
                    : supabaseSyncStatus === 'syncing'
                      ? 'text-amber-400'
                      : 'text-sky-400'
                }
              >
                Cloud:{' '}
                {supabaseSyncStatus === 'syncing'
                  ? 'Đang đồng bộ...'
                  : supabaseSyncStatus === 'error'
                    ? 'Lỗi'
                    : 'Supabase'}
              </span>
            </>
          )}
        </div>

        {/* Right Primary Action + Studio Mode */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center gap-1 p-0.5 rounded-lg bg-[#0b0d12] border border-slate-800">
            <button
              type="button"
              onClick={() => setStudioMode('easy')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                studioMode === 'easy'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Easy
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('pro')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                studioMode === 'pro'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Pro
            </button>
          </div>

          <button
            type="button"
            onClick={() => void saveNow()}
            className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5 text-amber-400" />
            <span>Lưu</span>
          </button>
        </div>
      </header>

      {/* Main Body: Left Sidebar + Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Desktop & Mobile Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-14 left-0 z-40 block' : 'hidden'
          } lg:static lg:block w-60 shrink-0 border-r border-slate-800 bg-[#0f131c] overflow-y-auto`}
        >
          <nav className="p-3 space-y-0.5">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveModule(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Workspace Canvas */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-[#0b0d12]">
          {!initialized ? (
            <div className="flex items-center justify-center h-64 text-xs text-slate-400">
              Đang khởi tạo cơ sở dữ liệu IndexedDB cục bộ...
            </div>
          ) : (
            renderWorkspace()
          )}
        </main>
      </div>
    </div>
  );
}
