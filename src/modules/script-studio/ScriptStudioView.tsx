import React, { useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FileText,
  GitMerge,
  Plus,
  Scissors,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  parseVietnameseScenePrompt,
  splitScriptIntoSceneDrafts,
} from '@/src/engines/scene-parser/vietnamesePromptParser';
import { composeSceneFromPrompt } from '@/src/engines/scene-composer/sceneComposer';
import { useStudioStore } from '@/src/store/useStudioStore';

export const ScriptStudioView: React.FC = () => {
  const {
    activeProject,
    characters,
    assets,
    actions,
    updateActiveProject,
    addScene,
    updateScene,
    deleteScene,
    duplicateScene,
    reorderScenes,
    selectScene,
    setActiveModule,
  } = useStudioStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let text = '';
      if (file.name.toLowerCase().endsWith('.docx')) {
        const zip = await JSZip.loadAsync(file);
        const xml = await zip.file('word/document.xml')?.async('string');
        if (xml) {
          const doc = new DOMParser().parseFromString(xml, 'application/xml');
          const paragraphs = Array.from(doc.getElementsByTagName('w:p'));
          text = paragraphs
            .map((p) =>
              Array.from(p.getElementsByTagName('w:t'))
                .map((t) => t.textContent || '')
                .join(''),
            )
            .filter(Boolean)
            .join('\n');
        }
      } else {
        text = await file.text();
        if (file.name.toLowerCase().endsWith('.srt')) {
          // Strip SRT timestamps/indices into clean dialogue lines
          text = text
            .split(/\r?\n/)
            .filter((line) => !/^\d+$/.test(line.trim()) && !/-->/.test(line))
            .join('\n');
        }
      }

      updateActiveProject((p) => ({ ...p, scriptRaw: text }));
      setStatusMsg(`Đã nhập kịch bản từ "${file.name}".`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Không thể đọc tệp kịch bản.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSplitScriptToScenes = () => {
    const drafts = splitScriptIntoSceneDrafts(activeProject.scriptRaw);
    if (drafts.length === 0) {
      setStatusMsg('Kịch bản đang trống. Vui lòng nhập nội dung kịch bản trước.');
      return;
    }

    drafts.forEach((draft, idx) => {
      const parsed = parseVietnameseScenePrompt(
        draft.description,
        characters,
        assets,
        actions,
        draft.dialogue,
      );
      const { scene } = composeSceneFromPrompt({
        order: activeProject.scenes.length + idx + 1,
        sceneName: draft.name,
        mode: activeProject.movieType,
        parseResult: parsed,
        characters,
        assets,
      });
      addScene(scene);
    });
    setStatusMsg(`Đã phân tích quy tắc và tạo ${drafts.length} phân cảnh mới vào dự án.`);
  };

  const handleSplitSceneAtMid = (sceneId: string) => {
    const idx = activeProject.scenes.findIndex((s) => s.id === sceneId);
    if (idx === -1) return;
    const s = activeProject.scenes[idx];
    const halfDur = Math.max(1, Number((s.duration / 2).toFixed(1)));
    updateScene(s.id, (prev) => ({
      ...prev,
      name: `${prev.name} (Phần 1)`,
      duration: halfDur,
    }));
    addScene({
      ...JSON.parse(JSON.stringify(s)),
      id: `scene-${Date.now()}-split`,
      name: `${s.name} (Phần 2)`,
      duration: halfDur,
    });
  };

  const handleMergeWithNext = (sceneId: string) => {
    const idx = activeProject.scenes.findIndex((s) => s.id === sceneId);
    if (idx === -1 || idx >= activeProject.scenes.length - 1) return;
    const curr = activeProject.scenes[idx];
    const next = activeProject.scenes[idx + 1];
    updateScene(curr.id, (prev) => ({
      ...prev,
      description: `${prev.description}\n${next.description}`.trim(),
      duration: prev.duration + next.duration,
      dialogues: [
        ...prev.dialogues,
        ...next.dialogues.map((d) => ({ ...d, startTime: d.startTime + prev.duration })),
      ],
    }));
    deleteScene(next.id);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Script Studio — Quản lý Kịch bản</h1>
          <p className="text-xs text-slate-400 mt-1">
            Nhập hoặc tải lên TXT, DOCX, SRT. Hệ thống phân tích tiêu đề cảnh, dấu phân cách "---" và trích xuất lời thoại hoàn toàn bằng quy tắc.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.srt,.docx"
            className="hidden"
            onChange={handleFileUpload}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Tải TXT / DOCX / SRT</span>
          </button>
          <button
            type="button"
            onClick={handleSplitScriptToScenes}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Chia Kịch Bản Thành Phân Cảnh</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Raw Script Editor */}
        <div className="rounded-xl border border-slate-800 bg-[#131823] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-white">Nội dung kịch bản gốc</h2>
            </div>
            <span className="text-xs text-slate-500 font-mono">
              {activeProject.scriptRaw.length} ký tự
            </span>
          </div>

          <textarea
            rows={16}
            value={activeProject.scriptRaw}
            onChange={(e) =>
              updateActiveProject((p) => ({ ...p, scriptRaw: e.target.value }))
            }
            placeholder={
              'Cảnh 1: Phòng ngủ ấm áp\nMột cậu bé tên An bước vào phòng, nhìn thấy hộp quà trên bàn...\nAn: "Ồ! Quà của ai đây?"\n---\nCảnh 2: Khu rừng cổ tích\n...'
            }
            className="w-full flex-1 rounded-lg border border-slate-700 bg-[#0b0d12] p-3.5 text-sm text-slate-100 leading-relaxed focus:border-amber-500 focus:outline-none"
          />
        </div>

        {/* Scene Structure List */}
        <div className="rounded-xl border border-slate-800 bg-[#131823] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Danh sách phân cảnh ({activeProject.scenes.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                const parsed = parseVietnameseScenePrompt(
                  'Nhân vật đứng trong phòng',
                  characters,
                  assets,
                  actions,
                );
                const { scene } = composeSceneFromPrompt({
                  order: activeProject.scenes.length + 1,
                  sceneName: `Phân cảnh ${activeProject.scenes.length + 1}`,
                  mode: activeProject.movieType,
                  parseResult: parsed,
                  characters,
                  assets,
                });
                addScene(scene);
              }}
              className="flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm cảnh trống</span>
            </button>
          </div>

          {activeProject.scenes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-700 p-8 text-center text-xs text-slate-500">
              Chưa có phân cảnh nào. Hãy bấm "Chia Kịch Bản Thành Phân Cảnh" hoặc dùng Automatic Scene Creator.
            </div>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {activeProject.scenes.map((scene, idx) => (
                <div
                  key={scene.id}
                  className="rounded-lg border border-slate-800 bg-[#0b0d12] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={scene.name}
                      onChange={(e) =>
                        updateScene(scene.id, (s) => ({ ...s, name: e.target.value }))
                      }
                      className="flex-1 bg-transparent text-sm font-semibold text-white focus:outline-none border-b border-transparent focus:border-amber-500"
                    />
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {scene.duration}s · {scene.objects.length} obj
                    </span>
                  </div>

                  <textarea
                    rows={2}
                    value={scene.description}
                    onChange={(e) =>
                      updateScene(scene.id, (s) => ({ ...s, description: e.target.value }))
                    }
                    className="w-full rounded-md border border-slate-800 bg-[#131823] px-2.5 py-1.5 text-xs text-slate-300"
                  />

                  {scene.dialogues.length > 0 && (
                    <div className="text-xs text-amber-300/90">
                      Thoại: {scene.dialogues.map((d) => `${d.characterName}: "${d.text}"`).join(' | ')}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        selectScene(scene.id);
                        setActiveModule(
                          scene.mode === '3d'
                            ? 'animation-3d'
                            : scene.mode === 'hybrid'
                              ? 'hybrid-studio'
                              : 'animation-2d',
                        );
                      }}
                      className="rounded bg-amber-500/15 px-2 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/25"
                    >
                      Mở Sân Khấu
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => reorderScenes(idx, idx - 1)}
                      className="p-1 rounded border border-slate-800 text-slate-400 disabled:opacity-30 hover:text-white"
                      title="Lên"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeProject.scenes.length - 1}
                      onClick={() => reorderScenes(idx, idx + 1)}
                      className="p-1 rounded border border-slate-800 text-slate-400 disabled:opacity-30 hover:text-white"
                      title="Xuống"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateScene(scene.id)}
                      className="p-1 rounded border border-slate-800 text-slate-400 hover:text-white"
                      title="Nhân bản cảnh"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSplitSceneAtMid(scene.id)}
                      className="p-1 rounded border border-slate-800 text-slate-400 hover:text-white"
                      title="Tách đôi cảnh"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                    </button>
                    {idx < activeProject.scenes.length - 1 && (
                      <button
                        type="button"
                        onClick={() => handleMergeWithNext(scene.id)}
                        className="p-1 rounded border border-slate-800 text-slate-400 hover:text-white"
                        title="Gộp với cảnh kế tiếp"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteScene(scene.id)}
                      className="ml-auto p-1 rounded border border-rose-900/40 text-rose-400 hover:bg-rose-950/50"
                      title="Xóa cảnh"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
