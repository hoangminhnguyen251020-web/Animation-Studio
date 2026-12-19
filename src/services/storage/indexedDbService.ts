import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import JSZip from 'jszip';
import {
  PROJECT_SCHEMA_VERSION,
  type AssetRecord,
  type CharacterProfile,
  type ProjectData,
} from '@/src/types/studio';

interface AnimationStudioDB extends DBSchema {
  projects: {
    key: string;
    value: ProjectData;
    indexes: { 'by-updated': number };
  };
  assets: {
    key: string;
    value: AssetRecord;
    indexes: { 'by-kind': string };
  };
  characters: {
    key: string;
    value: CharacterProfile;
    indexes: { 'by-name': string };
  };
  settings: {
    key: string;
    value: { key: string; value: unknown };
  };
}

const DB_NAME = 'animation-studio-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<AnimationStudioDB>> | null = null;

export function getStudioDb(): Promise<IDBPDatabase<AnimationStudioDB>> {
  if (!dbPromise) {
    dbPromise = openDB<AnimationStudioDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const pStore = db.createObjectStore('projects', { keyPath: 'id' });
          pStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('assets')) {
          const aStore = db.createObjectStore('assets', { keyPath: 'id' });
          aStore.createIndex('by-kind', 'kind');
        }
        if (!db.objectStoreNames.contains('characters')) {
          const cStore = db.createObjectStore('characters', { keyPath: 'id' });
          cStore.createIndex('by-name', 'name');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export function migrateProjectSchema(raw: ProjectData): ProjectData {
  const migrated = { ...raw };
  if (!migrated.schemaVersion || migrated.schemaVersion < PROJECT_SCHEMA_VERSION) {
    migrated.schemaVersion = PROJECT_SCHEMA_VERSION;
  }
  if (!Array.isArray(migrated.scenes)) migrated.scenes = [];
  if (!Array.isArray(migrated.tracks)) migrated.tracks = [];
  if (!Array.isArray(migrated.characterIds)) migrated.characterIds = [];
  if (typeof migrated.lowPerformanceMode !== 'boolean') {
    migrated.lowPerformanceMode = false;
  }
  return migrated;
}

export const IndexedDbService = {
  async listProjects(): Promise<ProjectData[]> {
    const db = await getStudioDb();
    const list = await db.getAllFromIndex('projects', 'by-updated');
    return list.reverse().map(migrateProjectSchema);
  },

  async getProject(id: string): Promise<ProjectData | undefined> {
    const db = await getStudioDb();
    const item = await db.get('projects', id);
    return item ? migrateProjectSchema(item) : undefined;
  },

  async saveProject(project: ProjectData): Promise<void> {
    const db = await getStudioDb();
    const clean = migrateProjectSchema({ ...project, updatedAt: Date.now() });
    await db.put('projects', clean);
  },

  async deleteProject(id: string): Promise<void> {
    const db = await getStudioDb();
    await db.delete('projects', id);
  },

  async listAssets(): Promise<AssetRecord[]> {
    const db = await getStudioDb();
    return db.getAll('assets');
  },

  async saveAsset(asset: AssetRecord): Promise<void> {
    const db = await getStudioDb();
    await db.put('assets', asset);
  },

  async deleteAsset(id: string): Promise<void> {
    const db = await getStudioDb();
    await db.delete('assets', id);
  },

  async listCharacters(): Promise<CharacterProfile[]> {
    const db = await getStudioDb();
    return db.getAll('characters');
  },

  async saveCharacter(character: CharacterProfile): Promise<void> {
    const db = await getStudioDb();
    await db.put('characters', { ...character, updatedAt: Date.now() });
  },

  async deleteCharacter(id: string): Promise<void> {
    const db = await getStudioDb();
    await db.delete('characters', id);
  },

  async getSetting<T>(key: string, fallback: T): Promise<T> {
    const db = await getStudioDb();
    const rec = await db.get('settings', key);
    return rec ? (rec.value as T) : fallback;
  },

  async setSetting<T>(key: string, value: T): Promise<void> {
    const db = await getStudioDb();
    await db.put('settings', { key, value });
  },

  async exportProjectZip(
    project: ProjectData,
    assets: AssetRecord[],
    characters: CharacterProfile[],
  ): Promise<Blob> {
    const zip = new JSZip();
    const referencedAssetIds = new Set<string>();

    for (const scene of project.scenes) {
      if (scene.backgroundAssetId) referencedAssetIds.add(scene.backgroundAssetId);
      for (const obj of scene.objects) {
        if (obj.assetId) referencedAssetIds.add(obj.assetId);
      }
      for (const dlg of scene.dialogues) {
        if (dlg.audioAssetId) referencedAssetIds.add(dlg.audioAssetId);
      }
    }
    for (const track of project.tracks) {
      for (const clip of track.clips) {
        if (clip.assetId) referencedAssetIds.add(clip.assetId);
      }
    }
    const projectChars = characters.filter(
      (c) =>
        project.characterIds.includes(c.id) ||
        project.scenes.some((s) => s.objects.some((o) => o.characterId === c.id)),
    );
    for (const c of projectChars) {
      if (c.avatarAssetId) referencedAssetIds.add(c.avatarAssetId);
      if (c.originalImageAssetId) referencedAssetIds.add(c.originalImageAssetId);
      if (c.model3DAssetId) referencedAssetIds.add(c.model3DAssetId);
      c.referenceAssetIds.forEach((id) => referencedAssetIds.add(id));
      Object.values(c.expressionAssetMap).forEach((id) => referencedAssetIds.add(id));
      Object.values(c.poseAssetMap).forEach((id) => referencedAssetIds.add(id));
    }

    const includedAssets = assets.filter((a) => referencedAssetIds.has(a.id) && !a.isBuiltIn);
    const assetManifest: Array<Omit<AssetRecord, 'blob'>> = [];

    const assetsFolder = zip.folder('assets');
    for (const asset of includedAssets) {
      const { blob, ...meta } = asset;
      assetManifest.push(meta);
      if (blob && assetsFolder) {
        assetsFolder.file(`${asset.id}.bin`, blob);
      }
    }

    zip.file('project.json', JSON.stringify(project, null, 2));
    zip.file('characters.json', JSON.stringify(projectChars, null, 2));
    zip.file('assets-manifest.json', JSON.stringify(assetManifest, null, 2));

    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  },

  async importProjectZip(file: File): Promise<{
    project: ProjectData;
    characters: CharacterProfile[];
    assets: AssetRecord[];
  }> {
    const zip = await JSZip.loadAsync(file);
    const projectRaw = await zip.file('project.json')?.async('string');
    if (!projectRaw) {
      throw new Error('Gói ZIP không hợp lệ: thiếu tệp project.json.');
    }
    const project = migrateProjectSchema(JSON.parse(projectRaw) as ProjectData);
    // Assign fresh ID on import to avoid accidental overwrite unless identical
    const charsRaw = await zip.file('characters.json')?.async('string');
    const characters: CharacterProfile[] = charsRaw ? JSON.parse(charsRaw) : [];

    const manifestRaw = await zip.file('assets-manifest.json')?.async('string');
    const manifest: Array<Omit<AssetRecord, 'blob'>> = manifestRaw ? JSON.parse(manifestRaw) : [];

    const assets: AssetRecord[] = [];
    for (const meta of manifest) {
      const binFile = zip.file(`assets/${meta.id}.bin`);
      let blob: Blob | undefined;
      if (binFile) {
        const ab = await binFile.async('arraybuffer');
        blob = new Blob([ab], { type: meta.mimeType || 'application/octet-stream' });
      }
      const record: AssetRecord = { ...meta, blob };
      assets.push(record);
      await this.saveAsset(record);
    }

    for (const c of characters) {
      await this.saveCharacter(c);
    }
    await this.saveProject(project);

    return { project, characters, assets };
  },

  async exportFullBackup(): Promise<Blob> {
    const [projects, assets, characters] = await Promise.all([
      this.listProjects(),
      this.listAssets(),
      this.listCharacters(),
    ]);
    const zip = new JSZip();
    zip.file('projects.json', JSON.stringify(projects, null, 2));
    zip.file('characters.json', JSON.stringify(characters, null, 2));
    const userAssets = assets.filter((a) => !a.isBuiltIn);
    const manifest: Array<Omit<AssetRecord, 'blob'>> = [];
    const folder = zip.folder('assets');
    for (const a of userAssets) {
      const { blob, ...meta } = a;
      manifest.push(meta);
      if (blob && folder) folder.file(`${a.id}.bin`, blob);
    }
    zip.file('assets-manifest.json', JSON.stringify(manifest, null, 2));
    return zip.generateAsync({ type: 'blob' });
  },
};
