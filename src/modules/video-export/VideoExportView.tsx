import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  exportProjectVideo,
  type ExportProgress,
} from '@/src/engines/export-engine/VideoExportEngine';
import { validateProjectForExport } from '@/src/engines/project-validator/projectValidator';
import { useStudioStore } from '@/src/store/useStudioStore';
import type { ExportConfig, ValidationIssue } from '@/src/types/studio';

export const VideoExportView: React.FC = () => {
  const { activeProject, characters, assets, setActiveModule } = useStudioStore();

  const [config, setConfig] = useState<ExportConfig>({
    aspectRatio: activeProject.aspectRatio,
    resolution: '720p',
    width: 1280,
    height: 720,
    fps: activeProject.fps,
    format: typeof VideoEncoder !== 'undefined' ? 'mp4' : 'webm',
    includeAudio: true,
    includeSubtitles: true,
  });

  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [exportResult, setExportResult] = useState<{
    url: string;
    filename: string;
    mimeType: string;
    size: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // Sync resolution dimensions from aspectRatio + preset
  const applyResolution = (
    ratio: ExportConfig['aspectRatio'],
    res: ExportConfig['resolution'],
  ) => {
    const baseLong = res === '4k' ? 3840 : res === '1080p' ? 1920 : 1280;
    const baseShort = res === '4k' ? 2160 : res === '1080p' ? 1080 : 720;
    let width = baseLong;
    let height = baseShort;
    if (ratio === '9:16') {
      width = baseShort;
      height = baseLong;
    } else if (ratio === '1:1') {
      width = baseShort;
      height = baseShort;
    }
    setConfig((c) => ({ ...c, aspectRatio: ratio, resolution: res, width, height }));
  };

  useEffect(() => {
    void validateProjectForExport(activeProject, characters, assets, config).then(setIssues);
  }, [activeProject, characters, assets, config]);

  const hasBlockingErrors = issues.some((i) => i.severity === 'error');

  const handleStartExport = async () => {
    setErrorMsg(null);
    if (exportResult) {
      URL.revokeObjectURL(exportResult.url);
      setExportResult(null);
    }

    const latestIssues = await validateProjectForExport(activeProject, characters, assets, config);
    setIssues(latestIssues);
    const blocking = latestIssues.find((i) => i.severity === 'error');
    if (blocking) {
      setErrorMsg(`${blocking.message} — ${blocking.fixHint}`);
      return;
    }

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const res = await exportProjectVideo(
        activeProject,
        characters,
        assets,
        config,
        setProgress,
        ac.signal,
      );
      const url = URL.createObjectURL(res.blob);
      setExportResult({
        url,
        filename: res.filename,
        mimeType: res.mimeType,
        size: res.blob.size,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'CANCELLED') {
        setProgress({
          phase: 'cancelled',
          percent: 0,
          currentFrame: 0,
          totalFrames: 0,
          message: 'Đã hủy quá trình xuất video.',
        });
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Lỗi kết xuất video.');
      }
    } finally {
      abortRef.current = null;
    }
  };

  const isRendering =
    progress?.phase === 'preparing' ||
    progress?.phase === 'rendering' ||
    progress?.phase === 'muxing';

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Video Export &amp; Project Validator</h1>
        <p className="text-xs text-slate-400 mt-1">
          Kiểm tra toàn vẹn dự án trước khi kết xuất theo thời gian dự án (WebCodecs MP4 H.264, MediaRecorder WebM và PNG).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Export Settings */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#131823] p-5 space-y-4 text-xs">
          <div className="font-semibold text-sm text-white">Cấu hình xuất phim</div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-slate-400">
              Tỷ lệ khung hình
              <select
                value={config.aspectRatio}
                onChange={(e) =>
                  applyResolution(
                    e.target.value as ExportConfig['aspectRatio'],
                    config.resolution,
                  )
                }
                className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-2 text-white mt-1"
              >
                <option value="16:9">16:9 (Ngang)</option>
                <option value="9:16">9:16 (Dọc Shorts/Reels)</option>
                <option value="1:1">1:1 (Vuông)</option>
                <option value="custom">Tùy chỉnh</option>
              </select>
            </label>

            <label className="text-slate-400">
              Độ phân giải
              <select
                value={config.resolution}
                onChange={(e) =>
                  applyResolution(
                    config.aspectRatio,
                    e.target.value as ExportConfig['resolution'],
                  )
                }
                className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-2 text-white mt-1"
              >
                <option value="720p">720p (HD)</option>
                <option value="1080p">1080p (Full HD)</option>
                <option value="4k">4K (UHD)</option>
              </select>
            </label>

            <label className="text-slate-400">
              FPS
              <select
                value={config.fps}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, fps: Number(e.target.value) as 24 | 30 | 60 }))
                }
                className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-2 text-white mt-1 font-mono"
              >
                <option value={24}>24 fps</option>
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </label>

            <label className="text-slate-400">
              Định dạng
              <select
                value={config.format}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, format: e.target.value as ExportConfig['format'] }))
                }
                className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-2 text-white mt-1"
              >
                <option value="mp4">MP4 (H.264 WebCodecs)</option>
                <option value="webm">WebM (MediaRecorder + Audio)</option>
                <option value="png-frame">PNG (Ảnh khung hình)</option>
              </select>
            </label>
          </div>

          <div className="text-slate-400 font-mono tabular-nums">
            Kích thước đầu ra: <span className="text-white">{config.width} × {config.height} px</span>
          </div>

          <div className="flex items-center gap-4 pt-1">
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.includeAudio}
                onChange={(e) => setConfig((c) => ({ ...c, includeAudio: e.target.checked }))}
              />
              <span>Bao gồm âm thanh</span>
            </label>
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.includeSubtitles}
                onChange={(e) => setConfig((c) => ({ ...c, includeSubtitles: e.target.checked }))}
              />
              <span>Hiển thị phụ đề</span>
            </label>
          </div>

          <div className="pt-3 flex items-center gap-2">
            {!isRendering ? (
              <button
                type="button"
                disabled={hasBlockingErrors}
                onClick={handleStartExport}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
              >
                <Film className="w-4 h-4" />
                <span>Bắt đầu Xuất Phim</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
              >
                <XCircle className="w-4 h-4" />
                <span>Hủy Xuất (Cancel)</span>
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-rose-200">
              {errorMsg}
            </div>
          )}

          {progress && (
            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{progress.message}</span>
                <span className="font-mono text-amber-400">{progress.percent}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${progress.percent}%` }}
                  className="h-full bg-amber-500 transition-all"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: Project Validator + Preview Result */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#131823] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">
                  Project Validator ({issues.length} kiểm tra)
                </h2>
              </div>
              {issues.length === 0 && (
                <span className="text-xs text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Dự án hợp lệ
                </span>
              )}
            </div>

            {issues.length === 0 ? (
              <div className="text-xs text-slate-400">
                Không phát hiện thiếu nhân vật, thiếu bối cảnh, xung đột Timeline hay lỗi bộ nhớ/codec.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {issues.map((issue) => (
                  <div
                    key={issue.id}
                    className={`rounded-lg border p-3 text-xs flex items-start justify-between gap-3 ${
                      issue.severity === 'error'
                        ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                        : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {issue.severity === 'error' ? (
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold">{issue.message}</div>
                        <div className="opacity-80 mt-0.5">{issue.fixHint}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveModule(issue.targetModule)}
                      className="rounded bg-black/30 px-2 py-1 font-medium underline shrink-0"
                    >
                      Đi tới sửa
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {exportResult && (
            <div className="rounded-xl border border-emerald-500/40 bg-[#131823] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-emerald-400">Xuất thành công!</div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5">
                    {exportResult.filename} · {(exportResult.size / 1024).toFixed(1)} KB
                  </div>
                </div>
                <a
                  href={exportResult.url}
                  download={exportResult.filename}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải xuống</span>
                </a>
              </div>

              {exportResult.mimeType.startsWith('image/') ? (
                <img
                  src={exportResult.url}
                  alt="Exported frame"
                  className="w-full max-h-72 object-contain rounded-lg bg-black"
                />
              ) : (
                <video
                  src={exportResult.url}
                  controls
                  className="w-full max-h-72 rounded-lg bg-black"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
