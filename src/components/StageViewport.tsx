import React, { useEffect, useRef, useState } from 'react';
import {
  Grid,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
} from 'lucide-react';
import {
  PixiStage2DEngine,
  preloadScene2DImages,
} from '@/src/engines/renderer-2d/PixiStage2DEngine';
import { ThreeStage3DEngine } from '@/src/engines/renderer-3d/ThreeStage3DEngine';
import { WebAudioEngine } from '@/src/engines/audio-engine/WebAudioEngine';
import { useStudioStore } from '@/src/store/useStudioStore';
import type { SceneData } from '@/src/types/studio';

interface StageViewportProps {
  scene: SceneData | null;
  viewModeOverride?: '2d' | '3d' | 'hybrid';
  interactive?: boolean;
  compact?: boolean;
}

export const StageViewport: React.FC<StageViewportProps> = ({
  scene,
  viewModeOverride,
  interactive = true,
  compact = false,
}) => {
  const {
    activeProject,
    assets,
    characters,
    selectedObjectId,
    selectObject,
    updateSceneObject,
    isPlaying,
    setIsPlaying,
    playheadTime,
    setPlayheadTime,
    showGridSnap,
    setShowGridSnap,
  } = useStudioStore();

  const host2DRef = useRef<HTMLDivElement | null>(null);
  const host3DRef = useRef<HTMLDivElement | null>(null);
  const engine2DRef = useRef<PixiStage2DEngine | null>(null);
  const engine3DRef = useRef<ThreeStage3DEngine | null>(null);

  const [wireframe3D, setWireframe3D] = useState(false);
  const [skeleton3D, setSkeleton3D] = useState(false);
  const [dragState, setDragState] = useState<{
    objectId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const effectiveMode = viewModeOverride || scene?.mode || activeProject.movieType;
  const show2D = effectiveMode === '2d' || effectiveMode === 'hybrid';
  const show3D = effectiveMode === '3d' || effectiveMode === 'hybrid';

  // Compute local scene time from project playhead
  const sceneTiming = React.useMemo(() => {
    if (!scene) return { start: 0, dur: 4, local: 0 };
    let cursor = 0;
    for (const s of activeProject.scenes) {
      const dur = Math.max(0.5, s.duration);
      if (s.id === scene.id) {
        return {
          start: cursor,
          dur,
          local: Math.max(0, Math.min(dur, playheadTime - cursor)),
        };
      }
      cursor += dur;
    }
    return { start: 0, dur: scene.duration, local: Math.min(scene.duration, playheadTime) };
  }, [activeProject.scenes, playheadTime, scene]);

  // Mount 2D Pixi/Canvas engine
  useEffect(() => {
    if (!show2D || !host2DRef.current) return;
    const engine = new PixiStage2DEngine();
    engine2DRef.current = engine;
    void engine.mount(host2DRef.current);
    return () => {
      engine.dispose();
      engine2DRef.current = null;
    };
  }, [show2D]);

  // Mount 3D Three.js engine
  useEffect(() => {
    if (!show3D || !host3DRef.current) return;
    const engine = new ThreeStage3DEngine();
    engine3DRef.current = engine;
    engine.mount(host3DRef.current, {
      transparent: effectiveMode === 'hybrid',
      interactive: effectiveMode === '3d',
    });
    return () => {
      engine.dispose();
      engine3DRef.current = null;
    };
  }, [show3D, effectiveMode]);

  // Preload 2D images when scene changes
  useEffect(() => {
    if (!scene) return;
    void preloadScene2DImages(scene, assets, characters);
  }, [scene, assets, characters]);

  // Render 2D + 3D frames whenever scene, playheadTime, or objects update
  useEffect(() => {
    if (!scene) return;
    if (show2D && engine2DRef.current) {
      engine2DRef.current.render(scene, sceneTiming.local, assets, characters, {
        showGrid: showGridSnap,
        selectedObjectId: interactive ? selectedObjectId : null,
        transparentBackground: false,
      });
    }
    if (show3D && engine3DRef.current) {
      engine3DRef.current.setOptions({
        wireframe: wireframe3D,
        showSkeleton: skeleton3D,
        showGrid: showGridSnap,
      });
      void engine3DRef.current
        .syncScene(scene, assets, characters, sceneTiming.local)
        .then(() => {
          engine3DRef.current?.renderFrame();
        });
    }
  }, [
    scene,
    sceneTiming.local,
    assets,
    characters,
    show2D,
    show3D,
    showGridSnap,
    selectedObjectId,
    interactive,
    wireframe3D,
    skeleton3D,
  ]);

  // Playback RAF loop
  useEffect(() => {
    if (!isPlaying) {
      WebAudioEngine.stopAll();
      return;
    }
    const totalDuration = Math.max(
      1,
      activeProject.scenes.reduce((a, s) => a + Math.max(0.5, s.duration), 0),
    );
    void WebAudioEngine.playTimelineFrom(playheadTime, activeProject.tracks, assets);

    let lastTs = performance.now();
    let rafId = 0;
    const step = (ts: number) => {
      const dt = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      const cur = useStudioStore.getState().playheadTime;
      const next = cur + dt;
      if (next >= totalDuration) {
        setPlayheadTime(0);
        setIsPlaying(false);
        WebAudioEngine.stopAll();
        return;
      }
      setPlayheadTime(next);
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      WebAudioEngine.stopAll();
    };
  }, [isPlaying, activeProject.scenes, activeProject.tracks, assets, setIsPlaying, setPlayheadTime]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !scene || effectiveMode === '3d') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const stageX = relX * 1920;
    const stageY = relY * 1080;

    // Hit-test 2D objects from top layer down
    const candidates = [...scene.objects]
      .filter((o) => o.visible && o.dimension === '2d' && !o.locked)
      .sort((a, b) => b.layerOrder - a.layerOrder);

    const hit = candidates.find(
      (obj) => Math.abs(obj.x - stageX) < 135 * obj.scaleX && Math.abs(obj.y - stageY) < 190 * obj.scaleY,
    );

    if (hit) {
      selectObject(hit.id);
      setDragState({
        objectId: hit.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: hit.x,
        origY: hit.y,
      });
    } else {
      selectObject(null);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState || !scene || !host2DRef.current) return;
    const rect = host2DRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragState.startClientX) / rect.width) * 1920;
    const dy = ((e.clientY - dragState.startClientY) / rect.height) * 1080;

    let nx = dragState.origX + dx;
    let ny = dragState.origY + dy;
    if (showGridSnap) {
      nx = Math.round(nx / 40) * 40;
      ny = Math.round(ny / 40) * 40;
    }

    updateSceneObject(scene.id, dragState.objectId, (obj) => ({
      ...obj,
      x: Math.round(nx),
      y: Math.round(ny),
    }));
  };

  const handleStagePointerUp = () => {
    setDragState(null);
  };

  const totalDur = Math.max(
    1,
    activeProject.scenes.reduce((a, s) => a + Math.max(0.5, s.duration), 0),
  );

  if (!scene) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#11151f] p-8 text-center min-h-[320px]">
        <p className="text-sm font-medium text-slate-300">Chưa có phân cảnh nào được chọn</p>
        <p className="mt-1 text-xs text-slate-500">
          Hãy tạo phân cảnh mới trong Automatic Scene Creator hoặc Script Studio để xem sân khấu.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col rounded-xl border border-slate-800 bg-[#0f131c] overflow-hidden">
      {/* Stage Canvas Area */}
      <div
        className={`relative w-full bg-[#090c12] select-none overflow-hidden ${
          compact ? 'aspect-video max-h-[320px]' : 'aspect-video max-h-[520px]'
        }`}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerLeave={handleStagePointerUp}
      >
        {show2D && <div ref={host2DRef} className="absolute inset-0 w-full h-full" />}
        {show3D && (
          <div
            ref={host3DRef}
            className={`absolute inset-0 w-full h-full ${
              effectiveMode === 'hybrid' ? 'pointer-events-none' : ''
            }`}
          />
        )}

        {/* Quiet top-left scene metadata overlay */}
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-md bg-black/70 px-2.5 py-1 text-xs text-slate-200 border border-white/10">
          <span className="font-medium text-amber-400">{scene.name}</span>
          <span className="text-slate-500">·</span>
          <span className="uppercase font-mono">{effectiveMode}</span>
          <span className="text-slate-500">·</span>
          <span className="font-mono tabular-nums">
            {sceneTiming.local.toFixed(2)}s / {sceneTiming.dur.toFixed(1)}s
          </span>
        </div>
      </div>

      {/* Transport & View Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#131823] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlayheadTime(0)}
            className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            title="Về đầu phim"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPlayheadTime(Math.max(0, playheadTime - 1 / activeProject.fps))}
            className="px-2 py-1 rounded-md text-xs font-mono text-slate-300 hover:bg-slate-800"
            title="Lùi 1 frame"
          >
            -1f
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Tạm dừng' : 'Phát thử'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setPlayheadTime(sceneTiming.start);
            }}
            className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            title="Dừng"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPlayheadTime(Math.min(totalDur, playheadTime + 1 / activeProject.fps))}
            className="px-2 py-1 rounded-md text-xs font-mono text-slate-300 hover:bg-slate-800"
            title="Tiến 1 frame"
          >
            +1f
          </button>
          <button
            type="button"
            onClick={() => setPlayheadTime(totalDur)}
            className="p-1.5 rounded-md text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            title="Đến cuối phim"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Scrubber */}
        <div className="flex-1 min-w-[140px] flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={totalDur}
            step={0.04}
            value={Math.min(totalDur, playheadTime)}
            onChange={(e) => {
              setIsPlaying(false);
              setPlayheadTime(parseFloat(e.target.value));
            }}
            className="w-full accent-amber-500 cursor-pointer"
          />
          <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
            {playheadTime.toFixed(2)}s / {totalDur.toFixed(1)}s
          </span>
        </div>

        {/* Stage Helpers */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowGridSnap(!showGridSnap)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showGridSnap
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Lưới Snap</span>
          </button>

          {show3D && (
            <>
              <button
                type="button"
                onClick={() => setWireframe3D(!wireframe3D)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  wireframe3D
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-400 hover:bg-slate-800'
                }`}
              >
                Wireframe
              </button>
              <button
                type="button"
                onClick={() => setSkeleton3D(!skeleton3D)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  skeleton3D
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:bg-slate-800'
                }`}
              >
                Skeleton
              </button>
              <button
                type="button"
                onClick={() => engine3DRef.current?.setCameraPreset('quarter')}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
                title="Đặt lại góc quay 3D"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {effectiveMode !== '3d' && (
            <button
              type="button"
              onClick={() => engine3DRef.current?.setCameraPreset('wide')}
              className="hidden"
              aria-hidden="true"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
