import React from 'react';
import {
  Clapperboard,
  Film,
  FolderOpen,
  Layers,
  Plus,
  Sparkles,
  Users,
  Video,
  Wand2,
} from 'lucide-react';
import { useStudioStore } from '@/src/store/useStudioStore';

export const DashboardView: React.FC = () => {
  const {
    activeProject,
    projects,
    characters,
    assets,
    studioMode,
    setStudioMode,
    setActiveModule,
    openProject,
  } = useStudioStore();

  const totalDuration = activeProject.scenes.reduce((acc, s) => acc + s.duration, 0);

  return (
    <div className="space-y-8 p-6 max-w-6xl mx-auto">
      {/* Hero Workspace Banner */}
      <div className="rounded-xl border border-slate-800 bg-[#131823] p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-amber-400">
            Studio Sản Xuất Phim Hoạt Hình Độc Lập · Không Phụ Thuộc AI API
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-white text-balance">
            ANIMATION STUDIO — Dựng Phim 2D, 3D &amp; Hybrid Từ Kịch Bản
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Tải nhân vật của bạn, nhập kịch bản hoặc prompt phân cảnh tiếng Việt. Hệ thống quy tắc sẽ tự động khớp nhân vật, biểu cảm, tư thế, chuỗi hành động, bối cảnh, âm thanh và xuất thành phim MP4/WebM ngay trên trình duyệt.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModule('movie-creator')}
            className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Movie</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('scene-creator')}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Wand2 className="w-4 h-4 text-sky-400" />
            <span>Dựng Cảnh Tự Động</span>
          </button>
        </div>
      </div>

      {/* Mode Switch & Quick Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#131823] p-4">
          <div className="text-xs text-slate-400">Dự án đang mở</div>
          <div className="mt-1 text-base font-semibold text-white truncate">{activeProject.name}</div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {activeProject.movieType.toUpperCase()} · {activeProject.aspectRatio} · {totalDuration.toFixed(1)}s
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#131823] p-4">
          <div className="text-xs text-slate-400">Phân cảnh trong dự án</div>
          <div className="mt-1 text-2xl font-bold text-white font-mono tabular-nums">
            {activeProject.scenes.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Đồng bộ trực tiếp với Timeline</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#131823] p-4">
          <div className="text-xs text-slate-400">Thư viện Nhân vật</div>
          <div className="mt-1 text-2xl font-bold text-white font-mono tabular-nums">
            {characters.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Hỗ trợ Character Lock đa cảnh</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#131823] p-4">
          <div className="text-xs text-slate-400">Tài nguyên &amp; Âm thanh</div>
          <div className="mt-1 text-2xl font-bold text-white font-mono tabular-nums">
            {assets.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Lưu trữ cục bộ bằng IndexedDB</div>
        </div>
      </div>

      {/* Studio Mode Selector */}
      <div className="rounded-xl border border-slate-800 bg-[#131823] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Chế độ làm việc (Studio Mode)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Chuyển đổi bất cứ lúc nào giữa giao diện từng bước cho người mới và giao diện chuyên nghiệp mà không mất dữ liệu.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0b0d12] border border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setStudioMode('easy')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              studioMode === 'easy'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            EASY STUDIO
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('pro')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              studioMode === 'pro'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            PROFESSIONAL STUDIO
          </button>
        </div>
      </div>

      {/* Core Production Workflow Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setActiveModule('character-studio')}
          className="text-left rounded-xl border border-slate-800 bg-[#131823] p-5 hover:border-amber-500/50 transition-colors"
        >
          <Users className="w-5 h-5 text-amber-400 mb-3" />
          <h3 className="text-sm font-semibold text-white">1. Character Studio</h3>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Tải ảnh 2D, ghép nhân vật phân lớp, gắn xương 2D Rig, nhập GLB/VRM/OBJ 3D hoặc tạo nhân vật hình khối.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('scene-creator')}
          className="text-left rounded-xl border border-slate-800 bg-[#131823] p-5 hover:border-sky-500/50 transition-colors"
        >
          <Sparkles className="w-5 h-5 text-sky-400 mb-3" />
          <h3 className="text-sm font-semibold text-white">2. Automatic Scene Creator</h3>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Phân tích prompt tiếng Việt theo ngữ cảnh, tự động gán biểu cảm, tư thế, hành động, bối cảnh, đạo cụ &amp; âm thanh.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('video-export')}
          className="text-left rounded-xl border border-slate-800 bg-[#131823] p-5 hover:border-emerald-500/50 transition-colors"
        >
          <Video className="w-5 h-5 text-emerald-400 mb-3" />
          <h3 className="text-sm font-semibold text-white">3. Timeline &amp; Video Export</h3>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Tinh chỉnh 13 track Timeline, trộn âm thanh Web Audio API và xuất MP4 H.264 / WebM 720p–4K.
          </p>
        </button>
      </div>

      {/* Recent Projects Table */}
      <div className="rounded-xl border border-slate-800 bg-[#131823] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-white">Dự án gần đây ({projects.length})</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('projects')}
            className="text-xs font-medium text-amber-400 hover:text-amber-300"
          >
            Quản lý tất cả →
          </button>
        </div>

        <div className="divide-y divide-slate-800/70">
          {projects.slice(0, 5).map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 hover:bg-slate-800/30 transition-colors"
            >
              <div>
                <div className="text-sm font-medium text-white">{p.name}</div>
                <div className="text-xs text-slate-500 mt-0.5 font-mono">
                  {p.movieType.toUpperCase()} · {p.genre} · {p.aspectRatio} · {p.scenes.length} cảnh
                </div>
              </div>
              <div className="flex items-center gap-2">
                {p.id === activeProject.id ? (
                  <button
                    type="button"
                    onClick={() => setActiveModule(p.scenes.length > 0 ? 'animation-2d' : 'scene-creator')}
                    className="flex items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-amber-400 hover:bg-slate-700"
                  >
                    <Clapperboard className="w-3.5 h-3.5" />
                    <span>Tiếp tục dựng</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await openProject(p.id);
                      setActiveModule('scene-creator');
                    }}
                    className="flex items-center gap-1.5 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Mở dự án</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick shortcut footer row */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 border-t border-slate-800/80 pt-4">
        <div className="flex items-center gap-2">
          <Layers className="w-3.5 h-3.5" />
          <span>Local-First Architecture · IndexedDB + ZIP Package · Zero AI API Dependency</span>
        </div>
      </div>
    </div>
  );
};
