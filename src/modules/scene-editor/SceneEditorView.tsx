import React, { useState } from 'react';
import {
  AlignCenter,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { StageViewport } from '@/src/components/StageViewport';
import { useStudioStore } from '@/src/store/useStudioStore';
import type { KeyframePoint, SceneLightingConfig, SceneObjectInstance } from '@/src/types/studio';

interface SceneEditorViewProps {
  modeFilter: '2d' | '3d' | 'hybrid';
}

export const SceneEditorView: React.FC<SceneEditorViewProps> = ({ modeFilter }) => {
  const {
    activeProject,
    characters,
    assets,
    expressions,
    poses,
    actions,
    selectedSceneId,
    selectedObjectId,
    playheadTime,
    selectScene,
    selectObject,
    updateScene,
    updateSceneObject,
    addObjectToScene,
    deleteObjectFromScene,
    setActiveModule,
  } = useStudioStore();

  const currentScene =
    activeProject.scenes.find((s) => s.id === selectedSceneId) ||
    activeProject.scenes[0] ||
    null;

  const selectedObj = currentScene?.objects.find((o) => o.id === selectedObjectId) || null;
  const [kfEasing, setKfEasing] = useState<KeyframePoint['easing']>('power1.inOut');

  const bgAssets = assets.filter((a) => a.kind === 'background');
  const propAssets = assets.filter((a) => a.kind === 'prop');

  const handleAddCharacterObj = (charId: string) => {
    if (!currentScene) return;
    const char = characters.find((c) => c.id === charId);
    if (!char) return;
    const dim: '2d' | '3d' =
      modeFilter === '3d' ? '3d' : modeFilter === '2d' ? '2d' : char.type === '3d' ? '3d' : '2d';
    const obj: SceneObjectInstance = {
      id: `obj-${Date.now()}`,
      name: char.name,
      kind: 'character',
      dimension: dim,
      characterId: char.id,
      assetId: char.originalImageAssetId || char.model3DAssetId,
      x: 960,
      y: 650,
      z: 0,
      rotation: 0,
      rotationX: 0,
      rotationZ: 0,
      scaleX: char.bodyProportions.widthScale || 1,
      scaleY: char.bodyProportions.heightScale || 1,
      scaleZ: 1,
      opacity: 1,
      layerOrder: currentScene.objects.length + 10,
      locked: false,
      visible: true,
      expressionId: char.defaultExpressionId,
      expressionIntensity: 0.85,
      poseId: char.defaultPoseId,
      actionIds: ['idle'],
      animationSpeed: 1,
      loopAnimation: true,
      keyframes: [],
    };
    addObjectToScene(currentScene.id, obj);
  };

  const handleAddPropObj = (assetId: string) => {
    if (!currentScene) return;
    const asset = assets.find((a) => a.id === assetId);
    if (!asset) return;
    const obj: SceneObjectInstance = {
      id: `obj-prop-${Date.now()}`,
      name: asset.name,
      kind: 'prop',
      dimension: modeFilter === '3d' ? '3d' : '2d',
      assetId: asset.id,
      x: 1120,
      y: 720,
      z: 0,
      rotation: 0,
      rotationX: 0,
      rotationZ: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
      opacity: 1,
      layerOrder: currentScene.objects.length + 1,
      locked: false,
      visible: true,
      expressionId: 'neutral',
      expressionIntensity: 0.5,
      poseId: 'standing',
      actionIds: [],
      animationSpeed: 1,
      loopAnimation: false,
      keyframes: [],
    };
    addObjectToScene(currentScene.id, obj);
  };

  const handleAddKeyframe = (prop: KeyframePoint['property'], val: number) => {
    if (!currentScene || !selectedObj) return;
    let sceneStart = 0;
    for (const s of activeProject.scenes) {
      if (s.id === currentScene.id) break;
      sceneStart += s.duration;
    }
    const localTime = Math.max(0, Number((playheadTime - sceneStart).toFixed(2)));
    const kf: KeyframePoint = {
      id: `kf-${Date.now()}`,
      time: localTime,
      property: prop,
      value: val,
      easing: kfEasing,
    };
    updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
      ...o,
      keyframes: [...o.keyframes.filter((k) => !(k.property === prop && Math.abs(k.time - localTime) < 0.05)), kf],
    }));
  };

  return (
    <div className="p-5 max-w-[1440px] mx-auto space-y-4">
      {/* Top Scene Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#131823] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-base font-bold text-white">
            {modeFilter === '2d'
              ? '2D Animation Studio (PixiJS + GSAP)'
              : modeFilter === '3d'
                ? '3D Animation Studio (Three.js)'
                : 'Hybrid 2D + 3D Studio'}
          </h1>

          <select
            value={currentScene?.id || ''}
            onChange={(e) => selectScene(e.target.value)}
            className="rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-1.5 text-xs text-white"
          >
            {activeProject.scenes.length === 0 && <option value="">Chưa có phân cảnh</option>}
            {activeProject.scenes.map((s) => (
              <option key={s.id} value={s.id}>
                Cảnh {s.order}: {s.name} ({s.duration}s)
              </option>
            ))}
          </select>
        </div>

        {currentScene && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleAddCharacterObj(e.target.value);
                e.target.value = '';
              }}
              className="rounded-md border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-slate-200"
            >
              <option value="">+ Thêm Nhân vật vào cảnh</option>
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleAddPropObj(e.target.value);
                e.target.value = '';
              }}
              className="rounded-md border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-slate-200"
            >
              <option value="">+ Thêm Đạo cụ</option>
              {propAssets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setActiveModule('timeline-editor')}
              className="rounded-md bg-amber-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-400"
            >
              Mở Timeline
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Main Stage */}
        <div className="lg:col-span-8 space-y-4">
          <StageViewport scene={currentScene} viewModeOverride={modeFilter} />

          {/* Object Layer Strip */}
          {currentScene && (
            <div className="rounded-xl border border-slate-800 bg-[#131823] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span>Đối tượng trên sân khấu ({currentScene.objects.length})</span>
                </div>
                <span className="text-xs text-slate-500">Kéo trực tiếp nhân vật 2D trên khung hình để đổi vị trí</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {currentScene.objects.map((obj) => (
                  <button
                    key={obj.id}
                    type="button"
                    onClick={() => selectObject(obj.id)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                      selectedObjectId === obj.id
                        ? 'border-amber-500 bg-amber-500/15 text-amber-300 font-semibold'
                        : 'border-slate-800 bg-[#0b0d12] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span>{obj.name}</span>
                    <span className="font-mono text-slate-500 uppercase">{obj.dimension}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Properties Panel */}
        <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#131823] p-4 space-y-4 max-h-[760px] overflow-y-auto">
          {!currentScene ? (
            <div className="text-xs text-slate-500">Hãy tạo phân cảnh trước trong Automatic Scene Creator.</div>
          ) : selectedObj ? (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div>
                  <div className="text-slate-500 uppercase font-mono">{selectedObj.kind} · {selectedObj.dimension}</div>
                  <div className="text-sm font-bold text-white">{selectedObj.name}</div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                        ...o,
                        visible: !o.visible,
                      }))
                    }
                    className="p-1.5 rounded border border-slate-700 text-slate-300"
                    title="Ẩn/Hiện"
                  >
                    {selectedObj.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                        ...o,
                        locked: !o.locked,
                      }))
                    }
                    className="p-1.5 rounded border border-slate-700 text-slate-300"
                    title="Khóa vị trí"
                  >
                    {selectedObj.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                        ...o,
                        x: 960,
                        y: 540,
                      }))
                    }
                    className="p-1.5 rounded border border-slate-700 text-slate-300"
                    title="Căn giữa khung"
                  >
                    <AlignCenter className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addObjectToScene(currentScene.id, {
                        ...JSON.parse(JSON.stringify(selectedObj)),
                        id: `obj-dup-${Date.now()}`,
                        x: selectedObj.x + 80,
                      })
                    }
                    className="p-1.5 rounded border border-slate-700 text-slate-300"
                    title="Nhân bản"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteObjectFromScene(currentScene.id, selectedObj.id)}
                    className="p-1.5 rounded border border-rose-900/50 text-rose-400"
                    title="Xóa"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Transform */}
              <div className="space-y-2">
                <div className="font-semibold text-slate-300">Transform (Vị trí / Xoay / Tỷ lệ)</div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-slate-400">
                    X
                    <input
                      type="number"
                      value={selectedObj.x}
                      onChange={(e) =>
                        updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                          ...o,
                          x: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white font-mono"
                    />
                  </label>
                  <label className="text-slate-400">
                    Y
                    <input
                      type="number"
                      value={selectedObj.y}
                      onChange={(e) =>
                        updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                          ...o,
                          y: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white font-mono"
                    />
                  </label>
                  <label className="text-slate-400">
                    Z / Depth
                    <input
                      type="number"
                      step={0.2}
                      value={selectedObj.z}
                      onChange={(e) =>
                        updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                          ...o,
                          z: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white font-mono"
                    />
                  </label>
                  <label className="text-slate-400">
                    Xoay (°)
                    <input
                      type="number"
                      value={selectedObj.rotation}
                      onChange={(e) =>
                        updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                          ...o,
                          rotation: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white font-mono"
                    />
                  </label>
                  <label className="text-slate-400">
                    Scale
                    <input
                      type="number"
                      step={0.1}
                      value={selectedObj.scaleX}
                      onChange={(e) => {
                        const v = Number(e.target.value) || 1;
                        updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                          ...o,
                          scaleX: v,
                          scaleY: v,
                          scaleZ: v,
                        }));
                      }}
                      className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white font-mono"
                    />
                  </label>
                  <label className="text-slate-400">
                    Opacity
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={1}
                      value={selectedObj.opacity}
                      onChange={(e) =>
                        updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                          ...o,
                          opacity: Math.max(0, Math.min(1, Number(e.target.value) || 1)),
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white font-mono"
                    />
                  </label>
                </div>
              </div>

              {/* Expression, Pose, Action */}
              {selectedObj.kind === 'character' && (
                <div className="space-y-2.5 pt-2 border-t border-slate-800">
                  <div className="font-semibold text-slate-300">Biểu cảm, Tư thế &amp; Hành động</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-slate-400">
                      Biểu cảm
                      <select
                        value={selectedObj.expressionId}
                        onChange={(e) =>
                          updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                            ...o,
                            expressionId: e.target.value,
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white mt-0.5"
                      >
                        {expressions.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.viName}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-slate-400">
                      Tư thế
                      <select
                        value={selectedObj.poseId}
                        onChange={(e) =>
                          updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                            ...o,
                            poseId: e.target.value,
                          }))
                        }
                        className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white mt-0.5"
                      >
                        {poses.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.viName}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block text-slate-400">
                    Hành động chính
                    <select
                      value={selectedObj.actionIds[0] || 'idle'}
                      onChange={(e) =>
                        updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                          ...o,
                          actionIds: [e.target.value],
                        }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white mt-0.5"
                    >
                      {actions.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.viName} ({a.duration}s)
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-slate-400">
                      Tốc độ ({selectedObj.animationSpeed}x)
                      <input
                        type="range"
                        min={0.25}
                        max={2.5}
                        step={0.25}
                        value={selectedObj.animationSpeed}
                        onChange={(e) =>
                          updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                            ...o,
                            animationSpeed: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-slate-300 pt-4">
                      <input
                        type="checkbox"
                        checked={selectedObj.loopAnimation}
                        onChange={(e) =>
                          updateSceneObject(currentScene.id, selectedObj.id, (o) => ({
                            ...o,
                            loopAnimation: e.target.checked,
                          }))
                        }
                      />
                      <span>Lặp hành động</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Keyframe Recording */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-300">
                    <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                    <span>Keyframe Animation ({selectedObj.keyframes.length})</span>
                  </div>
                  <select
                    value={kfEasing}
                    onChange={(e) => setKfEasing(e.target.value as KeyframePoint['easing'])}
                    className="rounded border border-slate-700 bg-[#0b0d12] px-1.5 py-0.5 text-xs text-slate-200"
                  >
                    <option value="linear">Linear</option>
                    <option value="power1.inOut">Ease InOut</option>
                    <option value="power2.out">Ease Out</option>
                    <option value="back.out">Back Out</option>
                    <option value="bounce.out">Bounce</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddKeyframe('x', selectedObj.x)}
                    className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700"
                  >
                    <Plus className="w-3 h-3 text-amber-400" /> Key X
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddKeyframe('y', selectedObj.y)}
                    className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700"
                  >
                    <Plus className="w-3 h-3 text-amber-400" /> Key Y
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddKeyframe('rotation', selectedObj.rotation)}
                    className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700"
                  >
                    <Plus className="w-3 h-3 text-amber-400" /> Key Rot
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddKeyframe('scaleX', selectedObj.scaleX)}
                    className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-slate-200 hover:bg-slate-700"
                  >
                    <Plus className="w-3 h-3 text-amber-400" /> Key Scale
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Scene Environment, Camera, Lighting Properties */
            <div className="space-y-4 text-xs">
              <div className="font-semibold text-white border-b border-slate-800 pb-2">
                Thuộc tính Phân cảnh: {currentScene.name}
              </div>

              <label className="block text-slate-400">
                Thời lượng cảnh (giây)
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={currentScene.duration}
                  onChange={(e) =>
                    updateScene(currentScene.id, (s) => ({
                      ...s,
                      duration: Math.max(1, Number(e.target.value) || 4),
                    }))
                  }
                  className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-white font-mono mt-1"
                />
              </label>

              <label className="block text-slate-400">
                Bối cảnh
                <select
                  value={currentScene.backgroundAssetId || ''}
                  onChange={(e) =>
                    updateScene(currentScene.id, (s) => ({
                      ...s,
                      backgroundAssetId: e.target.value || undefined,
                    }))
                  }
                  className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-white mt-1"
                >
                  <option value="">Nền trơn</option>
                  {bgAssets.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="font-semibold text-slate-300">Camera</div>
                <label className="block text-slate-400">
                  Zoom ({currentScene.camera.zoom.toFixed(2)}x)
                  <input
                    type="range"
                    min={0.6}
                    max={2.2}
                    step={0.05}
                    value={currentScene.camera.zoom}
                    onChange={(e) =>
                      updateScene(currentScene.id, (s) => ({
                        ...s,
                        camera: { ...s.camera, zoom: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-amber-500"
                  />
                </label>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="font-semibold text-slate-300">Ánh sáng (Lighting)</div>
                <select
                  value={currentScene.lighting.mood}
                  onChange={(e) =>
                    updateScene(currentScene.id, (s) => ({
                      ...s,
                      lighting: {
                        ...s.lighting,
                        mood: e.target.value as SceneLightingConfig['mood'],
                      },
                    }))
                  }
                  className="w-full rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-white"
                >
                  <option value="daylight">Ban ngày (Daylight)</option>
                  <option value="sunset">Hoàng hôn (Sunset)</option>
                  <option value="night">Ban đêm (Night)</option>
                  <option value="dramatic">Kịch tính (Dramatic)</option>
                  <option value="studio">Studio</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
