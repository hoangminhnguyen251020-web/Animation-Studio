import type { User } from '@supabase/supabase-js';
import {
  IndexedDbService,
  migrateProjectSchema,
} from '@/src/services/storage/indexedDbService';
import {
  getSupabaseClient,
  SUPABASE_MAX_ASSET_BYTES,
  SUPABASE_STORAGE_BUCKET,
} from '@/src/services/storage/supabaseClient';
import type { AssetRecord, CharacterProfile, ProjectData } from '@/src/types/studio';

export interface SyncSummary {
  pushedProjects: number;
  pulledProjects: number;
  pushedCharacters: number;
  pulledCharacters: number;
  pushedAssets: number;
  pulledAssets: number;
  skippedAssets: number;
  syncedAt: number;
}

interface RemoteProjectRow {
  id: string;
  user_id: string;
  name: string;
  movie_type: string;
  schema_version: number;
  client_updated_at: number;
  data: ProjectData;
  updated_at: string;
}

interface RemoteCharacterRow {
  id: string;
  user_id: string;
  name: string;
  type: string;
  client_updated_at: number;
  data: CharacterProfile;
  updated_at: string;
}

interface RemoteAssetRow {
  id: string;
  user_id: string;
  name: string;
  kind: AssetRecord['kind'];
  mime_type: string;
  size: number;
  storage_path: string | null;
  client_updated_at: number;
  meta: {
    width?: number;
    height?: number;
    duration?: number;
    tags?: string[];
    category?: string;
    dataUrl?: string;
    metadata?: AssetRecord['metadata'];
  };
  updated_at: string;
}

function formatSupabaseError(err: unknown): string {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err);

  if (/relation .* does not exist/i.test(msg) || /schema cache/i.test(msg)) {
    return 'Chưa tìm thấy bảng dữ liệu trên Supabase. Hãy mở tệp SQL trong Cài đặt và chạy trong Supabase SQL Editor trước.';
  }
  if (/row-level security/i.test(msg) || /permission denied/i.test(msg)) {
    return 'Không có quyền truy cập dữ liệu (RLS). Hãy kiểm tra lại trạng thái đăng nhập và các policy trong schema.sql.';
  }
  if (/bucket not found/i.test(msg)) {
    return 'Chưa tạo bucket Storage "studio-assets" trên Supabase. Hãy chạy đầy đủ tệp schema.sql.';
  }
  return msg || 'Lỗi đồng bộ Supabase không xác định.';
}

function sanitizePathSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function getLastSyncKey(userId: string): string {
  return `supabase:lastSyncAt:${userId}`;
}

export const SupabaseSyncService = {
  async getCurrentUser(): Promise<User | null> {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data, error } = await client.auth.getUser();
    if (error) return null;
    return data.user ?? null;
  },

  async signIn(email: string, password: string): Promise<User> {
    const client = getSupabaseClient();
    if (!client) {
      throw new Error('Supabase chưa được cấu hình biến môi trường VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.');
    }
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(formatSupabaseError(error));
    if (!data.user) throw new Error('Không nhận được thông tin tài khoản sau khi đăng nhập.');
    return data.user;
  },

  async signUp(email: string, password: string): Promise<{ user: User | null; needsConfirmation: boolean }> {
    const client = getSupabaseClient();
    if (!client) {
      throw new Error('Supabase chưa được cấu hình biến môi trường VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.');
    }
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(formatSupabaseError(error));
    return {
      user: data.user ?? null,
      needsConfirmation: Boolean(data.user && !data.session),
    };
  },

  async signOut(): Promise<void> {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) throw new Error(formatSupabaseError(error));
  },

  async getLastSyncAt(userId: string): Promise<number> {
    return IndexedDbService.getSetting<number>(getLastSyncKey(userId), 0);
  },

  async pushSingleProject(project: ProjectData, userId: string): Promise<void> {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase chưa được cấu hình.');

    const clean = migrateProjectSchema(project);
    const { error } = await client.from('studio_projects').upsert(
      {
        id: clean.id,
        user_id: userId,
        name: clean.name,
        movie_type: clean.movieType,
        schema_version: clean.schemaVersion,
        client_updated_at: clean.updatedAt,
        data: clean,
      },
      { onConflict: 'user_id,id' },
    );
    if (error) throw new Error(formatSupabaseError(error));
  },

  /**
   * Incremental delta sync (NO Realtime, NO full reload of unchanged data).
   * Only pushes records with updatedAt > lastSyncAt (or missing remotely)
   * and pulls records updated on server after lastSyncAt.
   */
  async syncIncremental(
    userId: string,
    options: {
      mode: 'both' | 'pull';
      includeAssetBlobs: boolean;
      forceFull?: boolean;
    },
  ): Promise<SyncSummary> {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase chưa được cấu hình.');

    const lastSyncAt = options.forceFull ? 0 : await this.getLastSyncAt(userId);
    const lastSyncIso = lastSyncAt > 0 ? new Date(lastSyncAt).toISOString() : null;
    const summary: SyncSummary = {
      pushedProjects: 0,
      pulledProjects: 0,
      pushedCharacters: 0,
      pulledCharacters: 0,
      pushedAssets: 0,
      pulledAssets: 0,
      skippedAssets: 0,
      syncedAt: Date.now(),
    };

    try {
      // 1. Load local IndexedDB records
      const [localProjects, localChars, localAssets] = await Promise.all([
        IndexedDbService.listProjects(),
        IndexedDbService.listCharacters(),
        IndexedDbService.listAssets(),
      ]);

      // 2. PUSH local changes newer than lastSyncAt
      if (options.mode === 'both') {
        const dirtyProjects = localProjects.filter((p) => p.updatedAt > lastSyncAt);
        if (dirtyProjects.length > 0) {
          const rows = dirtyProjects.map((p) => {
            const clean = migrateProjectSchema(p);
            return {
              id: clean.id,
              user_id: userId,
              name: clean.name,
              movie_type: clean.movieType,
              schema_version: clean.schemaVersion,
              client_updated_at: clean.updatedAt,
              data: clean,
            };
          });
          const { error } = await client
            .from('studio_projects')
            .upsert(rows, { onConflict: 'user_id,id' });
          if (error) throw error;
          summary.pushedProjects = rows.length;
        }

        const dirtyChars = localChars.filter((c) => c.updatedAt > lastSyncAt);
        if (dirtyChars.length > 0) {
          const rows = dirtyChars.map((c) => ({
            id: c.id,
            user_id: userId,
            name: c.name,
            type: c.type,
            client_updated_at: c.updatedAt,
            data: c,
          }));
          const { error } = await client
            .from('studio_characters')
            .upsert(rows, { onConflict: 'user_id,id' });
          if (error) throw error;
          summary.pushedCharacters = rows.length;
        }

        // Only push user-created assets, skip built-ins and large rendered videos
        const dirtyAssets = localAssets.filter(
          (a) => !a.isBuiltIn && a.createdAt > lastSyncAt,
        );
        for (const asset of dirtyAssets) {
          if (
            asset.mimeType.startsWith('video/') ||
            asset.size > SUPABASE_MAX_ASSET_BYTES
          ) {
            summary.skippedAssets++;
            continue;
          }

          let storagePath: string | null = null;
          if (options.includeAssetBlobs && asset.blob) {
            const safeUser = sanitizePathSegment(userId);
            const safeId = sanitizePathSegment(asset.id);
            storagePath = `${safeUser}/${safeId}.bin`;
            const { error: uploadErr } = await client.storage
              .from(SUPABASE_STORAGE_BUCKET)
              .upload(storagePath, asset.blob, {
                contentType: asset.mimeType || 'application/octet-stream',
                upsert: true,
              });
            if (uploadErr) throw uploadErr;
          }

          const { error: metaErr } = await client.from('studio_assets').upsert(
            {
              id: asset.id,
              user_id: userId,
              name: asset.name,
              kind: asset.kind,
              mime_type: asset.mimeType,
              size: asset.size,
              storage_path: storagePath,
              client_updated_at: asset.createdAt,
              meta: {
                width: asset.width,
                height: asset.height,
                duration: asset.duration,
                tags: asset.tags,
                category: asset.category,
                dataUrl: asset.dataUrl,
                metadata: asset.metadata,
              },
            },
            { onConflict: 'user_id,id' },
          );
          if (metaErr) throw metaErr;
          summary.pushedAssets++;
        }
      }

      // 3. PULL only remote rows changed after lastSyncIso
      let projQuery = client
        .from('studio_projects')
        .select('id, user_id, name, movie_type, schema_version, client_updated_at, data, updated_at')
        .eq('user_id', userId);
      if (lastSyncIso) projQuery = projQuery.gt('updated_at', lastSyncIso);
      const { data: remoteProjects, error: projPullErr } = await projQuery;
      if (projPullErr) throw projPullErr;

      const localProjectMap = new Map(localProjects.map((p) => [p.id, p]));
      for (const row of (remoteProjects || []) as RemoteProjectRow[]) {
        const local = localProjectMap.get(row.id);
        const remoteTs = row.client_updated_at || Date.parse(row.updated_at) || 0;
        if (!local || remoteTs >= local.updatedAt) {
          await IndexedDbService.saveProject(migrateProjectSchema(row.data));
          summary.pulledProjects++;
        }
      }

      let charQuery = client
        .from('studio_characters')
        .select('id, user_id, name, type, client_updated_at, data, updated_at')
        .eq('user_id', userId);
      if (lastSyncIso) charQuery = charQuery.gt('updated_at', lastSyncIso);
      const { data: remoteChars, error: charPullErr } = await charQuery;
      if (charPullErr) throw charPullErr;

      const localCharMap = new Map(localChars.map((c) => [c.id, c]));
      for (const row of (remoteChars || []) as RemoteCharacterRow[]) {
        const local = localCharMap.get(row.id);
        const remoteTs = row.client_updated_at || Date.parse(row.updated_at) || 0;
        if (!local || remoteTs >= local.updatedAt) {
          await IndexedDbService.saveCharacter(row.data);
          summary.pulledCharacters++;
        }
      }

      let assetQuery = client
        .from('studio_assets')
        .select('id, user_id, name, kind, mime_type, size, storage_path, client_updated_at, meta, updated_at')
        .eq('user_id', userId);
      if (lastSyncIso) assetQuery = assetQuery.gt('updated_at', lastSyncIso);
      const { data: remoteAssets, error: assetPullErr } = await assetQuery;
      if (assetPullErr) throw assetPullErr;

      const localAssetMap = new Map(localAssets.map((a) => [a.id, a]));
      for (const row of (remoteAssets || []) as RemoteAssetRow[]) {
        const existing = localAssetMap.get(row.id);
        if (existing && (existing.blob || existing.dataUrl)) continue;

        let blob: Blob | undefined;
        if (options.includeAssetBlobs && row.storage_path) {
          const { data: fileBlob, error: dlErr } = await client.storage
            .from(SUPABASE_STORAGE_BUCKET)
            .download(row.storage_path);
          if (!dlErr && fileBlob) {
            blob = fileBlob;
          }
        }

        const record: AssetRecord = {
          id: row.id,
          name: row.name,
          kind: row.kind,
          mimeType: row.mime_type,
          size: row.size,
          width: row.meta?.width,
          height: row.meta?.height,
          duration: row.meta?.duration,
          createdAt: row.client_updated_at || Date.parse(row.updated_at) || Date.now(),
          tags: row.meta?.tags || [],
          category: row.meta?.category,
          dataUrl: row.meta?.dataUrl,
          metadata: row.meta?.metadata,
          blob,
          isBuiltIn: false,
        };
        await IndexedDbService.saveAsset(record);
        summary.pulledAssets++;
      }

      await IndexedDbService.setSetting(getLastSyncKey(userId), summary.syncedAt);
      return summary;
    } catch (err) {
      throw new Error(formatSupabaseError(err));
    }
  },
};
