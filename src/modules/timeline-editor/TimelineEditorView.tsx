import React, { useState } from 'react';
import {
  Clipboard,
  Copy,
  Lock,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { StageViewport } from '@/src/components/StageViewport';
import { useStudioStore } from '@/src/store/useStudioStore';
import type { TimelineClip } from '@/src/types/studio';

export const TimelineEditorView: React.FC = () => {
  const {
    activeProject,
    selectedSceneId,
    selectedClipId,
    playheadTime,
    timelineZoom,
    timelineSnap,
    undoStack,
    redoStack,
    setPlayheadTime,
    setTimelineZoom,
    setTimelineSnap,
    selectClip,
    updateTracks,
    syncTimelineFromScenes,
    copyClip,
    pasteClip,
    undo,
    redo,
  } = useStudioStore();

  const [dragInfo, setDragInfo] = useState<{
    clipId: string;
    trackId: string;
    mode: 'move' | 'trim-right';
    startX: number;
    origStart: number;
    origDur: number;
  } | null>(null);

  const totalDuration = Math.max(
    6,
    activeProject.scenes.reduce((a, s) => a + Math.max(0.5, s.duration), 0),
  );

  // Resolve current scene at playhead
  const activeSceneAtPlayhead = React.useMemo(() => {
    let cursor = 0;
    for (const s of activeProject.scenes) {
      if (playheadTime <= cursor + s.duration) return s;
      cursor += s.duration;
    }
    return (
      activeProject.scenes.find((s) => s.id === selectedSceneId) ||
      activeProject.scenes[0] ||
      null
    );
  }, [activeProject.scenes, playheadTime, selectedSceneId]);

  const selectedClip: { clip: TimelineClip; trackId: string } | null = React.useMemo(() => {
    for (const t of activeProject.tracks) {
      const found = t.clips.find((c) => c.id === selectedClipId);
      if (found) return { clip: found, trackId: t.id };
    }
    return null;
  }, [activeProject.tracks, selectedClipId]);

  const handleClipPointerDown = (
    e: React.PointerEvent,
    trackId: string,
    clip: TimelineClip,
    mode: 'move' | 'trim-right',
  ) => {
    e.stopPropagation();
    selectClip(clip.id);
    const track = activeProject.tracks.find((t) => t.id === trackId);
    if (track?.locked) return;
    setDragInfo({
      clipId: clip.id,
      trackId,
      mode,
      startX: e.clientX,
      origStart: clip.startTime,
      origDur: clip.duration,
    });
  };

  const handleTimelinePointerMove = (e: React.PointerEvent) => {
    if (!dragInfo) return;
    const dxSec = (e.clientX - dragInfo.startX) / timelineZoom;
    const snap = (v: number) => (timelineSnap ? Math.round(v * 4) / 4 : Number(v.toFixed(2)));

    updateTracks((tracks) =>
      tracks.map((t) => {
        if (t.id !== dragInfo.trackId) return t;
        return {
          ...t,
          clips: t.clips.map((c) => {
            if (c.id !== dragInfo.clipId) return c;
            if (dragInfo.mode === 'move') {
              return { ...c, startTime: Math.max(0, snap(dragInfo.origStart + dxSec)) };
            }
            return { ...c, duration: Math.max(0.25, snap(dragInfo.origDur + dxSec)) };
          }),
        };
      }),
    );
  };

  const handleSplitSelected = () => {
    if (!selectedClip) return;
    const { clip, trackId } = selectedClip;
    const rel = playheadTime - clip.startTime;
    if (rel <= 0.2 || rel >= clip.duration - 0.2) return;
    const firstDur = Number(rel.toFixed(2));
    const secondDur = Number((clip.duration - firstDur).toFixed(2));
    const secondClip: TimelineClip = {
      ...JSON.parse(JSON.stringify(clip)),
      id: `clip-split-${Date.now()}`,
      startTime: playheadTime,
      duration: secondDur,
    };
    updateTracks((tracks) =>
      tracks.map((t) =>
        t.id === trackId
          ? {
              ...t,
              clips: [
                ...t.clips.map((c) => (c.id === clip.id ? { ...c, duration: firstDur } : c)),
                secondClip,
              ],
            }
          : t,
      ),
    );
  };

  const handleDuplicateSelected = () => {
    if (!selectedClip) return;
    const { clip, trackId } = selectedClip;
    const dup: TimelineClip = {
      ...JSON.parse(JSON.stringify(clip)),
      id: `clip-dup-${Date.now()}`,
      startTime: clip.startTime + clip.duration,
    };
    updateTracks((tracks) =>
      tracks.map((t) => (t.id === trackId ? { ...t, clips: [...t.clips, dup] } : t)),
    );
  };

  const handleDeleteSelected = () => {
    if (!selectedClip) return;
    updateTracks((tracks) =>
      tracks.map((t) =>
        t.id === selectedClip.trackId
          ? { ...t, clips: t.clips.filter((c) => c.id !== selectedClip.clip.id) }
          : t,
      ),
    );
    selectClip(null);
  };

  const rulerWidth = Math.max(800, Math.ceil((totalDuration + 4) * timelineZoom));

  return (
    <div
      className="p-4 lg:p-6 max-w-[1440px] mx-auto space-y-4"
      onPointerMove={handleTimelinePointerMove}
      onPointerUp={() => setDragInfo(null)}
    >
      {/* Synchronized Top Stage Preview */}
      <StageViewport scene={activeSceneAtPlayhead} compact />

      {/* Timeline Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#131823] px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={undo}
            className="p-1.5 rounded border border-slate-700 text-slate-300 disabled:opacity-35 hover:bg-slate-800"
            title="Hoàn tác (Undo)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={redo}
            className="p-1.5 rounded border border-slate-700 text-slate-300 disabled:opacity-35 hover:bg-slate-800"
            title="Làm lại (Redo)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <span className="mx-1 text-slate-700">|</span>

          <button
            type="button"
            disabled={!selectedClip}
            onClick={handleSplitSelected}
            className="flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1.5 text-slate-200 disabled:opacity-35 hover:bg-slate-800"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Cắt tại Playhead</span>
          </button>
          <button
            type="button"
            disabled={!selectedClip}
            onClick={handleDuplicateSelected}
            className="flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1.5 text-slate-200 disabled:opacity-35 hover:bg-slate-800"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Nhân bản</span>
          </button>
          <button
            type="button"
            disabled={!selectedClip}
            onClick={() => selectedClip && copyClip(selectedClip.clip)}
            className="rounded border border-slate-700 px-2.5 py-1.5 text-slate-200 disabled:opacity-35 hover:bg-slate-800"
          >
            Copy
          </button>
          <button
            type="button"
            onClick={() =>
              pasteClip(selectedClip?.trackId || activeProject.tracks[0]?.id, playheadTime)
            }
            className="flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1.5 text-slate-200 hover:bg-slate-800"
          >
            <Clipboard className="w-3.5 h-3.5" />
            <span>Paste</span>
          </button>
          <button
            type="button"
            disabled={!selectedClip}
            onClick={handleDeleteSelected}
            className="flex items-center gap-1 rounded border border-rose-900/50 px-2.5 py-1.5 text-rose-400 disabled:opacity-35 hover:bg-rose-950/40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={syncTimelineFromScenes}
            className="rounded bg-slate-800 px-2.5 py-1.5 text-amber-300 hover:bg-slate-700"
          >
            Đồng bộ từ Phân cảnh
          </button>
          <button
            type="button"
            onClick={() => setTimelineSnap(!timelineSnap)}
            className={`rounded border px-2.5 py-1.5 ${
              timelineSnap
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                : 'border-slate-700 text-slate-400'
            }`}
          >
            Snap 0.25s
          </button>
          <button
            type="button"
            onClick={() => setTimelineZoom(timelineZoom - 12)}
            className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTimelineZoom(timelineZoom + 12)}
            className="p-1.5 rounded border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 13-Track Multi-Layer Grid */}
      <div className="rounded-xl border border-slate-800 bg-[#0e121b] overflow-hidden flex">
        {/* Track Headers */}
        <div className="w-48 shrink-0 border-r border-slate-800 bg-[#131823]">
          <div className="h-8 border-b border-slate-800 px-3 flex items-center text-xs font-mono text-slate-500">
            TRACKS (13)
          </div>
          {activeProject.tracks.map((track) => (
            <div
              key={track.id}
              className="h-10 border-b border-slate-800/70 px-2.5 flex items-center justify-between gap-1 text-xs"
            >
              <span className="truncate text-slate-200 font-medium">{track.name}</span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    updateTracks((ts) =>
                      ts.map((t) => (t.id === track.id ? { ...t, muted: !t.muted } : t)),
                    )
                  }
                  className="p-1 text-slate-400 hover:text-white"
                  title="Tắt tiếng / Mute"
                >
                  {track.muted ? (
                    <VolumeX className="w-3 h-3 text-rose-400" />
                  ) : (
                    <Volume2 className="w-3 h-3" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateTracks((ts) =>
                      ts.map((t) => (t.id === track.id ? { ...t, locked: !t.locked } : t)),
                    )
                  }
                  className="p-1 text-slate-400 hover:text-white"
                  title="Khóa track"
                >
                  {track.locked ? (
                    <Lock className="w-3 h-3 text-amber-400" />
                  ) : (
                    <Unlock className="w-3 h-3" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Scrollable Tracks & Playhead */}
        <div className="flex-1 overflow-x-auto relative select-none">
          <div style={{ width: rulerWidth }} className="relative">
            {/* Time Ruler */}
            <div
              className="h-8 border-b border-slate-800 bg-[#131823] relative cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const sec = Math.max(0, (e.clientX - rect.left) / timelineZoom);
                setPlayheadTime(Number(sec.toFixed(2)));
              }}
            >
              {Array.from({ length: Math.ceil(totalDuration + 4) }).map((_, sec) => (
                <div
                  key={sec}
                  style={{ left: sec * timelineZoom }}
                  className="absolute top-0 bottom-0 border-l border-slate-700/70 pl-1 text-[10px] font-mono text-slate-400 pt-1"
                >
                  {sec}s
                </div>
              ))}
            </div>

            {/* Track Rows */}
            {activeProject.tracks.map((track) => (
              <div
                key={track.id}
                className="h-10 border-b border-slate-800/70 relative bg-[#0b0d12]/60"
              >
                {track.clips.map((clip) => {
                  const left = clip.startTime * timelineZoom;
                  const width = Math.max(18, clip.duration * timelineZoom);
                  const isSel = selectedClipId === clip.id;
                  return (
                    <div
                      key={clip.id}
                      onPointerDown={(e) => handleClipPointerDown(e, track.id, clip, 'move')}
                      style={{
                        left,
                        width,
                        backgroundColor: clip.color || '#334155',
                      }}
                      className={`absolute top-1 bottom-1 rounded px-2 flex items-center justify-between text-[11px] font-medium text-white cursor-grab overflow-hidden ${
                        isSel ? 'ring-2 ring-amber-400 z-10' : 'opacity-90 hover:opacity-100'
                      }`}
                    >
                      <span className="truncate">{clip.label}</span>
                      {/* Trim right handle */}
                      <div
                        onPointerDown={(e) =>
                          handleClipPointerDown(e, track.id, clip, 'trim-right')
                        }
                        className="w-2 h-full cursor-ew-resize bg-black/30 hover:bg-white/40 shrink-0 -mr-2"
                      />
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Playhead Needle */}
            <div
              style={{ left: playheadTime * timelineZoom }}
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-400 z-20"
            >
              <div className="w-2.5 h-2.5 -ml-1 bg-amber-400 rotate-45" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
