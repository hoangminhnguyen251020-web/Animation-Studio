import React, { useRef, useState } from 'react';
import {
  Archive,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  Edit3,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { IndexedDbService } from '@/src/services/storage/indexedDbService';
import { useStudioStore } from '@/src/store/useStudioStore';

export const ProjectsView: React.FC = () => {
  const {
    projects,
    activeProject,
    assets,
    characters,
    openProject,
    renameProject,
    duplicateProject,
    deleteProject,
    setActiveModule,
    initStudio,
    supabaseUser,
    supabaseSyncStatus,
    syncWithSupabase,
    pushActiveProjectToSupabase,
  } = useStudioStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const handleExportZip = async (projId: string) => {
    const proj = projects.find((p) => p.id === projId);
    if (!proj) return;
    setStatusMsg('Đang nén gói dự án ZIP...');
    try {
      const blob = await IndexedDbService.exportProjectZip(proj, assets, characters);
      downloadBlob(blob, `${proj.name.replace(/\s+/g, '_')}.animstudio.zip`);
      setStatusMsg(`Đã xuất gói ZIP cho "${proj.name}".`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Lỗi xuất ZIP');
    }
  };

  const handleImportZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg('Đang giải nén và phục hồi dự án...');
    try {
      const res = await IndexedDbService.importProjectZip(file);
      await useStudioStore.setState({ initialized: false });
      await initStudio();
      await openProject(res.project.id);
      setStatusMsg(`Đã nhập thành công dự án "${res.project.name}".`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Tệp ZIP không hợp lệ');
    } finally {
      e.target.value = '';
    }
  };

  const handleBackupAll = async () => {
    setStatusMsg('Đang tạo bản sao lưu toàn bộ Studio...');
    const blob = await IndexedDbService.exportFullBackup();
    downloadBlob(blob, `animation_studio_backup_${new Date().toISOString().slice(0, 10)}.zip`);
    setStatusMsg('Đã tải xuống bản sao lưu toàn bộ dữ liệu.');
  };

  const handleSyncSupabase = async () => {
    if (!supabaseUser) {
      setActiveModule('settings');
      return;
    }
    setStatusMsg('Đang đồng bộ tăng dần với Supabase...');
    const summary = await syncWithSupabase({ includeAssetBlobs: true });
    if (summary) {
      const skipped =
        summary.skippedAssets > 0
          ? ` (bỏ qua ${summary.skippedAssets} tệp video/>25MB)`
          : '';
      setStatusMsg(
        `Đã đồng bộ Supabase: đẩy ${summary.pushedProjects} dự án/${summary.pushedCharacters} nhân vật/${summary.pushedAssets} tài nguyên · kéo ${summary.pulledProjects} dự án/${summary.pulledCharacters} nhân vật/${summary.pulledAssets} tài nguyên${skipped}.`,
      );
    } else {
      const err = useStudioStore.getState().supabaseError;
      setStatusMsg(err || 'Lỗi đồng bộ Supabase.');
    }
  };

  const handlePushActiveProject = async () => {
    setStatusMsg(`Đang đẩy "${activeProject.name}" lên Supabase...`);
    const ok = await pushActiveProjectToSupabase();
    if (ok) {
      setStatusMsg(`Đã đẩy dự án "${activeProject.name}" lên Supabase.`);
    } else {
      const err = useStudioStore.getState().supabaseError;
      setStatusMsg(err || 'Lỗi đẩy dự án lên Supabase.');
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Quản lý Dự án (My Projects)</h1>
          <p className="text-xs text-slate-400 mt-1">
            Lưu trữ tự động vào IndexedDB. Hỗ trợ đóng gói ZIP Project Package gồm JSON, nhân vật, hình ảnh, mô hình 3D và âm thanh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={zipInputRef}
            type="file"
            accept=".zip"
            className="hidden"
            onChange={handleImportZip}
          />
          <button
            type="button"
            onClick={() => zipInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Nhập gói ZIP</span>
          </button>
          <button
            type="button"
            disabled={supabaseSyncStatus === 'syncing'}
            onClick={() => void handleSyncSupabase()}
            className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/20 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Cloud className="w-3.5 h-3.5 text-sky-400" />
            <span>
              {supabaseSyncStatus === 'syncing' ? 'Đang đồng bộ...' : 'Đồng bộ Supabase'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleBackupAll}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Sao lưu toàn bộ</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('movie-creator')}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo phim mới</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {projects.map((proj) => {
          const isActive = proj.id === activeProject.id;
          const totalDur = proj.scenes.reduce((a, s) => a + s.duration, 0);
          return (
            <div
              key={proj.id}
              className={`rounded-xl border p-5 transition-colors ${
                isActive
                  ? 'border-amber-500/60 bg-[#161c29]'
                  : 'border-slate-800 bg-[#131823]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                {editingId === proj.id ? (
                  <form
                    className="flex items-center gap-2 flex-1"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await renameProject(proj.id, editName);
                      setEditingId(null);
                    }}
                  >
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 rounded-md border border-slate-700 bg-[#0b0d12] px-2.5 py-1 text-sm text-white"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="rounded-md bg-amber-500 px-2.5 py-1 text-xs font-semibold text-slate-950"
                    >
                      Lưu
                    </button>
                  </form>
                ) : (
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-white">{proj.name}</h3>
                      {isActive && (
                        <span className="text-xs font-medium text-amber-400">· Đang mở</span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
                      {proj.movieType.toUpperCase()} · {proj.genre} · {proj.width}x{proj.height} ·{' '}
                      {proj.scenes.length} cảnh ({totalDur.toFixed(1)}s)
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Cập nhật: {new Date(proj.updatedAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await openProject(proj.id);
                    setActiveModule('scene-creator');
                  }}
                  className="flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>Mở</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(proj.id);
                    setEditName(proj.name);
                  }}
                  className="flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Đổi tên</span>
                </button>
                <button
                  type="button"
                  onClick={() => duplicateProject(proj.id)}
                  className="flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Nhân bản</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportZip(proj.id)}
                  className="flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5 text-sky-400" />
                  <span>Xuất ZIP</span>
                </button>
                {isActive && supabaseUser && (
                  <button
                    type="button"
                    disabled={supabaseSyncStatus === 'syncing'}
                    onClick={() => void handlePushActiveProject()}
                    className="flex items-center gap-1 rounded-md border border-sky-500/30 px-2.5 py-1.5 text-xs text-sky-300 hover:bg-sky-500/10 disabled:opacity-50"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>Đẩy lên Cloud</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (projects.length <= 1) {
                      setStatusMsg('Cần giữ lại ít nhất 1 dự án trong Studio.');
                      return;
                    }
                    void deleteProject(proj.id);
                  }}
                  className="ml-auto flex items-center gap-1 rounded-md border border-rose-900/50 px-2.5 py-1.5 text-xs text-rose-400 hover:bg-rose-950/50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
