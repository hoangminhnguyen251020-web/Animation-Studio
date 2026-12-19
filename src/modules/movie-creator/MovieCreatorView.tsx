import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Film, Sparkles, Wand2 } from 'lucide-react';
import { StageViewport } from '@/src/components/StageViewport';
import { parseVietnameseScenePrompt, splitScriptIntoSceneDrafts } from '@/src/engines/scene-parser/vietnamesePromptParser';
import { composeSceneFromPrompt } from '@/src/engines/scene-composer/sceneComposer';
import { useStudioStore } from '@/src/store/useStudioStore';
import type { AspectRatioPreset, MovieType } from '@/src/types/studio';

const GENRES = [
  'Truyện cổ tích',
  'Câu chuyện đời sống',
  'Giáo dục',
  'Phiêu lưu',
  'Hài hước',
  'Gia đình',
  'Fantasy',
  'Quảng cáo',
  'Tự chọn',
];

const STEPS = [
  '1. Tên phim',
  '2. Loại phim',
  '3. Thể loại',
  '4. Tỷ lệ khung hình',
  '5. Kịch bản / Prompt',
  '6. Nhân vật',
  '7. Bối cảnh',
  '8. Tạo phân cảnh',
  '9. Xem trước',
  '10. Xuất phim',
];

export const MovieCreatorView: React.FC = () => {
  const {
    activeProject,
    characters,
    assets,
    actions,
    createProject,
    addScene,
    setActiveModule,
  } = useStudioStore();

  const [step, setStep] = useState(0);
  const [quickMode, setQuickMode] = useState(false);

  const [movieName, setMovieName] = useState('Hành Trình Của An');
  const [movieType, setMovieType] = useState<MovieType>('2d');
  const [genre, setGenre] = useState('Truyện cổ tích');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioPreset>('16:9');
  const [customW, setCustomW] = useState(1920);
  const [customH, setCustomH] = useState(1080);
  const [scriptText, setScriptText] = useState(
    'Cảnh 1: Phòng ngủ ấm áp\nMột cậu bé tên An bước vào phòng, nhìn thấy hộp quà trên bàn, ngạc nhiên, tiến lại gần và mở hộp quà.\nAn: "Chà! Hộp quà này từ đâu tới vậy?"\n---\nCảnh 2: Khu rừng cổ tích\nCậu bé An vui vẻ bước đi trong khu rừng và vẫy tay chào.\nAn: "Ngày hôm nay thật tuyệt vời!"',
  );
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>(
    characters.slice(0, 1).map((c) => c.id),
  );
  const [selectedBgId, setSelectedBgId] = useState<string>(
    assets.find((a) => a.kind === 'background')?.id || 'bg-bedroom',
  );
  const [generatedCount, setGeneratedCount] = useState(0);

  const bgAssets = assets.filter((a) => a.kind === 'background');

  const handleGenerateMovie = async () => {
    const proj = await createProject({
      name: movieName,
      movieType,
      genre,
      aspectRatio,
      width: customW,
      height: customH,
      scriptRaw: scriptText,
      characterIds: selectedCharIds,
    });

    const drafts = splitScriptIntoSceneDrafts(scriptText);
    const chosenChars = characters.filter((c) => selectedCharIds.includes(c.id));

    drafts.forEach((draft, idx) => {
      const parseResult = parseVietnameseScenePrompt(
        draft.description,
        chosenChars.length > 0 ? chosenChars : characters,
        assets,
        actions,
        draft.dialogue,
      );
      const { scene } = composeSceneFromPrompt({
        order: idx + 1,
        sceneName: draft.name,
        mode: proj.movieType,
        parseResult,
        characters,
        assets,
        overrideCharacterIds: selectedCharIds.length > 0 ? selectedCharIds : undefined,
        overrideBackgroundAssetId: parseResult.detectedBackground?.matchedAssetId || selectedBgId,
      });
      addScene(scene);
    });

    setGeneratedCount(drafts.length);
    setStep(8);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Movie Creator — Trung tâm Tạo Phim Mới</h1>
          <p className="text-xs text-slate-400 mt-1">
            Quy trình 10 bước chuẩn hóa từ ý tưởng, kịch bản, nhân vật, bối cảnh đến tự động dựng phân cảnh.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setQuickMode(!quickMode)}
          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            quickMode
              ? 'border-amber-500 bg-amber-500/15 text-amber-300'
              : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>{quickMode ? 'Đang bật: Quick Movie Builder' : 'Chuyển sang Quick Movie Builder'}</span>
        </button>
      </div>

      {/* Stepper */}
      {!quickMode && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`rounded-lg border px-2.5 py-2 text-left text-xs transition-colors truncate ${
                step === idx
                  ? 'border-amber-500 bg-amber-500/15 text-amber-300 font-semibold'
                  : idx < step
                    ? 'border-emerald-700/60 bg-emerald-950/30 text-emerald-300'
                    : 'border-slate-800 bg-[#131823] text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Quick Movie Builder Single-Screen Mode OR 10-step Wizard */}
      <div className="rounded-xl border border-slate-800 bg-[#131823] p-6 space-y-5">
        {(quickMode || step === 0) && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">Bước 1: Nhập tên bộ phim</label>
            <input
              value={movieName}
              onChange={(e) => setMovieName(e.target.value)}
              placeholder="Ví dụ: Cậu Bé Và Hộp Quà Bí Mật"
              className="w-full rounded-lg border border-slate-700 bg-[#0b0d12] px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
        )}

        {(quickMode || step === 1) && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">Bước 2: Chọn loại phim</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {([
                { id: '2d', title: '2D Animation', desc: 'PixiJS + GSAP, Sprite & 2D Bone Rig' },
                { id: '3d', title: '3D Animation', desc: 'Three.js, GLB/VRM & Skeleton Mixer' },
                { id: 'hybrid', title: 'Hybrid Animation', desc: 'Kết hợp nhân vật 2D/3D trên cùng khung hình' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMovieType(t.id)}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    movieType === t.id
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-slate-800 bg-[#0b0d12] hover:border-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold text-white">{t.title}</div>
                  <div className="text-xs text-slate-400 mt-1">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {(!quickMode && step === 2) && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">Bước 3: Chọn thể loại</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {GENRES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenre(g)}
                  className={`rounded-lg border px-3 py-2.5 text-xs font-medium text-left transition-colors ${
                    genre === g
                      ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                      : 'border-slate-800 bg-[#0b0d12] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        )}

        {(!quickMode && step === 3) && (
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-300">Bước 4: Chọn tỷ lệ khung hình</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['16:9', '9:16', '1:1', 'custom'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setAspectRatio(r)}
                  className={`rounded-lg border p-3 text-center text-sm font-semibold transition-colors ${
                    aspectRatio === r
                      ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                      : 'border-slate-800 bg-[#0b0d12] text-slate-300'
                  }`}
                >
                  {r === 'custom' ? 'Tùy chỉnh' : r}
                </button>
              ))}
            </div>
            {aspectRatio === 'custom' && (
              <div className="flex items-center gap-3 pt-2">
                <input
                  type="number"
                  value={customW}
                  onChange={(e) => setCustomW(Number(e.target.value) || 1280)}
                  className="w-28 rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-1.5 text-sm text-white font-mono"
                />
                <span className="text-slate-400">×</span>
                <input
                  type="number"
                  value={customH}
                  onChange={(e) => setCustomH(Number(e.target.value) || 720)}
                  className="w-28 rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-1.5 text-sm text-white font-mono"
                />
              </div>
            )}
          </div>
        )}

        {(quickMode || step === 4) && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">
              Bước 5: Nhập kịch bản hoặc prompt phân cảnh (phân tách các cảnh bằng "Cảnh X:" hoặc "---")
            </label>
            <textarea
              rows={6}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#0b0d12] p-3.5 text-sm text-slate-100 leading-relaxed focus:border-amber-500 focus:outline-none"
            />
          </div>
        )}

        {(quickMode || step === 5) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Bước 6: Quản lý &amp; Chọn nhân vật tham gia
              </label>
              <button
                type="button"
                onClick={() => setActiveModule('character-studio')}
                className="text-xs text-sky-400 hover:underline"
              >
                + Mở Character Studio để tải ảnh/mô hình
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {characters.map((c) => {
                const picked = selectedCharIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setSelectedCharIds((prev) =>
                        prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                      )
                    }
                    className={`flex items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                      picked
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-slate-800 bg-[#0b0d12] hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{c.name}</div>
                      <div className="text-xs text-slate-400">
                        {c.type.toUpperCase()} · {c.clothing || 'Nhân vật thư viện'}
                      </div>
                    </div>
                    {picked && <Check className="w-4 h-4 text-amber-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {(quickMode || step === 6) && (
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">Bước 7: Chọn bối cảnh mặc định</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {bgAssets.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setSelectedBgId(bg.id)}
                  className={`rounded-lg border overflow-hidden text-left transition-colors ${
                    selectedBgId === bg.id
                      ? 'border-amber-500 ring-1 ring-amber-500'
                      : 'border-slate-800 bg-[#0b0d12]'
                  }`}
                >
                  {bg.dataUrl && (
                    <img
                      src={bg.dataUrl}
                      alt={bg.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-20 object-cover"
                    />
                  )}
                  <div className="p-2 text-xs font-medium text-slate-200 truncate">{bg.name}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {(quickMode || step === 7) && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-amber-200">
                Bước 8: Sẵn sàng phân tích kịch bản &amp; tạo các phân cảnh
              </h3>
              <p className="text-xs text-amber-100/80 mt-0.5">
                Hệ thống sẽ tách cảnh, gán nhân vật, biểu cảm, hành động, đạo cụ, thoại và đồng bộ Timeline tự động.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateMovie}
              className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>Tạo Dự Án &amp; Dựng Cảnh</span>
            </button>
          </div>
        )}

        {(!quickMode && step === 8) && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-emerald-400">
                Bước 9: Đã tạo {generatedCount || activeProject.scenes.length} phân cảnh cho "{activeProject.name}"
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('timeline-editor')}
                className="text-xs text-sky-400 hover:underline"
              >
                Mở Timeline Editor chi tiết →
              </button>
            </div>
            <StageViewport scene={activeProject.scenes[0] || null} compact />
          </div>
        )}

        {(!quickMode && step === 9) && (
          <div className="space-y-4 text-center py-6">
            <Film className="w-10 h-10 text-amber-400 mx-auto" />
            <h3 className="text-base font-semibold text-white">Bước 10: Xuất bản bộ phim</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Kiểm tra lỗi dự án bằng Project Validator và kết xuất thành video MP4 H.264 hoặc WebM.
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('video-export')}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              <span>Đi tới Video Export</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {!quickMode && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-800">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 disabled:opacity-40 hover:bg-slate-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại</span>
            </button>
            <button
              type="button"
              disabled={step === 9}
              onClick={() => setStep((s) => Math.min(9, s + 1))}
              className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-white disabled:opacity-40 hover:bg-slate-700"
            >
              <span>Tiếp tục</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
