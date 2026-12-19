import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { StageViewport } from '@/src/components/StageViewport';
import { WebAudioEngine } from '@/src/engines/audio-engine/WebAudioEngine';
import { composeSceneFromPrompt } from '@/src/engines/scene-composer/sceneComposer';
import { parseVietnameseScenePrompt } from '@/src/engines/scene-parser/vietnamesePromptParser';
import { useStudioStore } from '@/src/store/useStudioStore';
import type { AssetRecord, MovieType, SceneData } from '@/src/types/studio';

export const AutomaticSceneCreatorView: React.FC = () => {
  const {
    activeProject,
    characters,
    assets,
    expressions,
    poses,
    actions,
    addScene,
    addAsset,
    setActiveModule,
    selectScene,
  } = useStudioStore();

  const [sceneName, setSceneName] = useState('Phân cảnh Hộp Quà Bất Ngờ');
  const [prompt, setPrompt] = useState(
    'Một cậu bé tên An bước vào phòng, nhìn thấy hộp quà trên bàn, ngạc nhiên, tiến lại gần và mở hộp quà.',
  );
  const [dialogue, setDialogue] = useState('An: "Ồ! Hộp quà này từ đâu ra vậy?"');
  const [mode, setMode] = useState<MovieType>(activeProject.movieType);
  const [durationOverride, setDurationOverride] = useState<number | undefined>(undefined);

  // Interactive User Overrides before confirming
  const [overrideCharIds, setOverrideCharIds] = useState<string[]>([]);
  const [overrideBgId, setOverrideBgId] = useState<string>('');
  const [overridePropIds, setOverridePropIds] = useState<string[]>([]);
  const [overrideExprId, setOverrideExprId] = useState<string>('');
  const [overridePoseId, setOverridePoseId] = useState<string>('');
  const [arrangementSeed, setArrangementSeed] = useState(0);
  const [confirmedMsg, setConfirmedMsg] = useState<string | null>(null);

  const parseResult = useMemo(
    () => parseVietnameseScenePrompt(prompt, characters, assets, actions, dialogue),
    [prompt, characters, assets, actions, dialogue],
  );

  // Compose live preview scene
  const previewResult = useMemo(() => {
    const composed = composeSceneFromPrompt({
      sceneId: 'preview-auto-scene',
      order: activeProject.scenes.length + 1,
      sceneName,
      mode,
      parseResult,
      characters,
      assets,
      overrideCharacterIds: overrideCharIds.length > 0 ? overrideCharIds : undefined,
      overrideBackgroundAssetId: overrideBgId || undefined,
      overridePropAssetIds: overridePropIds.length > 0 ? overridePropIds : undefined,
      overrideExpressionId: overrideExprId || undefined,
      overridePoseId: overridePoseId || undefined,
      overrideDuration: durationOverride,
    });

    // Deterministic arrangement offset if user clicked Regenerate Arrangement
    if (arrangementSeed > 0) {
      composed.scene.objects = composed.scene.objects.map((o, idx) => ({
        ...o,
        x:
          o.kind === 'character'
            ? 480 + ((idx * 320 + arrangementSeed * 140) % 900)
            : 1080 + ((idx * 180 + arrangementSeed * 90) % 500),
      }));
    }
    return composed;
  }, [
    activeProject.scenes.length,
    sceneName,
    mode,
    parseResult,
    characters,
    assets,
    overrideCharIds,
    overrideBgId,
    overridePropIds,
    overrideExprId,
    overridePoseId,
    durationOverride,
    arrangementSeed,
  ]);

  const bgAssets = assets.filter((a) => a.kind === 'background');
  const propAssets = assets.filter((a) => a.kind === 'prop');

  const handleQuickUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'background' | 'prop',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = `asset-${kind}-${Date.now()}`;
    const rec: AssetRecord = {
      id,
      name: file.name.replace(/\.[^.]+$/, ''),
      kind,
      mimeType: file.type || 'image/png',
      size: file.size,
      createdAt: Date.now(),
      tags: [file.name.toLowerCase()],
      blob: file,
    };
    await addAsset(rec);
    if (kind === 'background') setOverrideBgId(id);
    else setOverridePropIds((prev) => [...prev, id]);
    e.target.value = '';
  };

  const handleConfirmScene = () => {
    const finalScene: SceneData = {
      ...previewResult.scene,
      id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    addScene(finalScene);
    selectScene(finalScene.id);
    setConfirmedMsg(
      `Đã thêm phân cảnh "${finalScene.name}" (${finalScene.duration}s) vào Dự án & Timeline!`,
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            Automatic Scene Creator — Dựng Phân Cảnh Tự Động (Rule-Based)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Phân tích kịch bản tiếng Việt theo ngữ cảnh &amp; từ điển quy tắc (hỗ trợ phát hiện phủ định như "không vui"). Không gọi bất kỳ AI API nào.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPrompt(
                'Một cậu bé tên An bước vào phòng, nhìn thấy hộp quà trên bàn, ngạc nhiên, tiến lại gần và mở hộp quà.',
              );
              setDialogue('An: "Ồ! Hộp quà này thật bất ngờ!"');
              setOverrideCharIds([]);
              setOverrideExprId('');
              setOverridePoseId('');
            }}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            Mẫu 1: Hộp quà bất ngờ
          </button>
          <button
            type="button"
            onClick={() => {
              setPrompt('Cậu bé An không vui khi đứng nhìn trời mưa ngoài khu rừng.');
              setDialogue('An: "Trời mưa buồn quá..."');
              setOverrideCharIds([]);
              setOverrideExprId('');
              setOverridePoseId('');
            }}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            Mẫu 2: Kiểm tra phủ định ("không vui")
          </button>
        </div>
      </div>

      {confirmedMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between gap-3">
          <span>{confirmedMsg}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveModule('timeline-editor')}
              className="font-semibold underline text-emerald-300"
            >
              Mở Timeline Editor
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveModule(
                  mode === '3d' ? 'animation-3d' : mode === 'hybrid' ? 'hybrid-studio' : 'animation-2d',
                )
              }
              className="font-semibold underline text-amber-300"
            >
              Mở Sân Khấu Chỉnh Sửa
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Input + Rule Breakdown */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#131823] p-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tên phân cảnh</label>
                <input
                  value={sceneName}
                  onChange={(e) => setSceneName(e.target.value)}
                  className="w-full rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Chế độ cảnh</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as MovieType)}
                  className="w-full rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-1.5 text-xs text-white"
                >
                  <option value="2d">2D Animation</option>
                  <option value="3d">3D Animation</option>
                  <option value="hybrid">Hybrid (2D + 3D)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Prompt mô tả phân cảnh
              </label>
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0b0d12] p-3 text-sm text-white focus:border-amber-500 focus:outline-none"
                placeholder="Nhập hành động, nhân vật, cảm xúc, địa điểm, đạo cụ..."
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Lời thoại (tùy chọn)</label>
              <textarea
                rows={2}
                value={dialogue}
                onChange={(e) => setDialogue(e.target.value)}
                placeholder='Tên nhân vật: "Lời thoại"'
                className="w-full rounded-lg border border-slate-700 bg-[#0b0d12] p-2.5 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Ghi đè Nhân vật</label>
                <select
                  value={overrideCharIds[0] || ''}
                  onChange={(e) => setOverrideCharIds(e.target.value ? [e.target.value] : [])}
                  className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-white"
                >
                  <option value="">Tự khớp từ prompt</option>
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.type.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Ghi đè Biểu cảm</label>
                <select
                  value={overrideExprId}
                  onChange={(e) => setOverrideExprId(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-white"
                >
                  <option value="">Tự đề xuất</option>
                  {expressions.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.viName} ({ex.name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Ghi đè Tư thế</label>
                <select
                  value={overridePoseId}
                  onChange={(e) => setOverridePoseId(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-white"
                >
                  <option value="">Tự đề xuất</option>
                  {poses.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.viName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Thời lượng (giây)</label>
                <input
                  type="number"
                  min={2}
                  max={60}
                  value={durationOverride ?? parseResult.estimatedDuration}
                  onChange={(e) => setDurationOverride(Number(e.target.value) || undefined)}
                  className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-slate-400">Bối cảnh</span>
                  <label className="text-sky-400 cursor-pointer hover:underline flex items-center gap-0.5">
                    <Upload className="w-3 h-3" /> Tải mới
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleQuickUpload(e, 'background')}
                    />
                  </label>
                </div>
                <select
                  value={overrideBgId}
                  onChange={(e) => setOverrideBgId(e.target.value)}
                  className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1.5 text-white"
                >
                  <option value="">Tự khớp từ prompt</option>
                  {bgAssets.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-slate-400">Thêm Đạo cụ</span>
                  <label className="text-sky-400 cursor-pointer hover:underline flex items-center gap-0.5">
                    <Upload className="w-3 h-3" /> Tải mới
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleQuickUpload(e, 'prop')}
                    />
                  </label>
                </div>
                <select
                  value={overridePropIds[0] || ''}
                  onChange={(e) => setOverridePropIds(e.target.value ? [e.target.value] : [])}
                  className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1.5 text-white"
                >
                  <option value="">Tự khớp từ prompt</option>
                  {propAssets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Parser Diagnostic Output */}
          <div className="rounded-xl border border-slate-800 bg-[#131823] p-4 space-y-3 text-xs">
            <div className="font-semibold text-white">Kết quả phân tích quy tắc (Parser Breakdown)</div>

            {parseResult.missingWarnings.length > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-1 text-amber-200">
                {parseResult.missingWarnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 text-slate-300">
              <div>
                <span className="text-slate-500">Nhân vật khớp: </span>
                {parseResult.detectedCharacters.length > 0
                  ? parseResult.detectedCharacters
                      .map((c) => {
                        const obj = characters.find((x) => x.id === c.matchedCharacterId);
                        return obj ? `${obj.name} (${c.confidence})` : `${c.extractedName} (${c.confidence})`;
                      })
                      .join(', ')
                  : 'Chưa xác định'}
              </div>

              <div>
                <span className="text-slate-500">Biểu cảm đề xuất: </span>
                {parseResult.detectedExpressions.length > 0
                  ? parseResult.detectedExpressions
                      .map((e) => `${e.expressionId} (${e.reason})`)
                      .join('; ')
                  : 'neutral (mặc định)'}
              </div>

              <div>
                <span className="text-slate-500">Bối cảnh / Đạo cụ: </span>
                {parseResult.detectedBackground?.keyword || 'Chưa nêu'} · Đạo cụ:{' '}
                {parseResult.detectedProps.map((p) => p.keyword).join(', ') || 'Không'}
              </div>

              <div>
                <span className="text-slate-500">Chuỗi hành động ({parseResult.actionSequence.length} bước):</span>
                <ol className="mt-1 space-y-1 pl-4 list-decimal font-mono text-emerald-300">
                  {parseResult.actionSequence.map((st) => (
                    <li key={st.id}>
                      {st.label} [{st.startTime}s → {(st.startTime + st.duration).toFixed(1)}s]
                    </li>
                  ))}
                </ol>
              </div>

              {parseResult.suggestedSfx.length > 0 && (
                <div className="pt-1">
                  <span className="text-slate-500">Âm thanh gợi ý: </span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {parseResult.suggestedSfx.map((sfx) => (
                      <button
                        key={sfx.sfxPresetId}
                        type="button"
                        onClick={() => {
                          const sfxAsset = assets.find(
                            (a) => a.metadata?.sfxPresetId === sfx.sfxPresetId,
                          );
                          if (sfxAsset) void WebAudioEngine.previewAsset(sfxAsset);
                        }}
                        className="flex items-center gap-1 rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-xs text-teal-300 hover:border-teal-500"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{sfx.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Live Scene Preview + Confirm / Regenerate */}
        <div className="lg:col-span-7 space-y-4">
          <StageViewport scene={previewResult.scene} viewModeOverride={mode} interactive={false} />

          <div className="rounded-xl border border-slate-800 bg-[#131823] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              Camera gợi ý: <strong className="text-white uppercase">{parseResult.suggestedCamera}</strong> · Ánh sáng:{' '}
              <strong className="text-white">{parseResult.suggestedLighting}</strong> · Thời lượng:{' '}
              <strong className="text-white font-mono">{previewResult.scene.duration}s</strong>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setArrangementSeed((s) => s + 1)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sắp xếp lại bố cục</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmScene}
                className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Xác nhận &amp; Lưu Phân Cảnh</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#131823] p-4 text-xs text-slate-400 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Sau khi xác nhận, phân cảnh và toàn bộ 13 track Timeline tương ứng sẽ được tự động tạo để bạn tinh chỉnh thêm trong Scene Editor &amp; Timeline Editor.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
