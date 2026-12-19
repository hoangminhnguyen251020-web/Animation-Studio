import React, { useState } from 'react';
import { Download, Music, Pause, Play, Plus, Upload, Volume2 } from 'lucide-react';
import { WebAudioEngine } from '@/src/engines/audio-engine/WebAudioEngine';
import { useStudioStore } from '@/src/store/useStudioStore';
import type { AssetRecord, TimelineClip } from '@/src/types/studio';

export const AudioStudioView: React.FC = () => {
  const {
    activeProject,
    assets,
    playheadTime,
    updateTracks,
    addAsset,
    updateScene,
  } = useStudioStore();

  const [selectedAudioId, setSelectedAudioId] = useState<string>('');
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [targetTrackId, setTargetTrackId] = useState<'track-voice' | 'track-music' | 'track-sfx'>('track-sfx');
  const [volume, setVolume] = useState(0.8);
  const [fadeIn, setFadeIn] = useState(0.1);
  const [fadeOut, setFadeOut] = useState(0.2);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const audioAssets = assets.filter((a) => a.kind === 'audio');
  const selectedAsset = audioAssets.find((a) => a.id === selectedAudioId) || audioAssets[0];

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = `asset-audio-${Date.now()}`;
    const rec: AssetRecord = {
      id,
      name: file.name,
      kind: 'audio',
      mimeType: file.type || 'audio/mpeg',
      size: file.size,
      duration: 3.0,
      createdAt: Date.now(),
      tags: ['audio', file.name.toLowerCase()],
      blob: file,
    };
    const buf = await WebAudioEngine.getBufferForAsset(rec);
    if (buf) {
      rec.duration = Number(buf.duration.toFixed(2));
      setWaveformPeaks(WebAudioEngine.extractWaveformPeaks(buf, 64));
    }
    await addAsset(rec);
    setSelectedAudioId(id);
    setStatusMsg(`Đã nạp tệp âm thanh "${file.name}" (${rec.duration}s).`);
    e.target.value = '';
  };

  const handleSelectAndInspect = async (asset: AssetRecord) => {
    setSelectedAudioId(asset.id);
    const buf = await WebAudioEngine.getBufferForAsset(asset);
    if (buf) {
      setWaveformPeaks(WebAudioEngine.extractWaveformPeaks(buf, 64));
    }
  };

  const handleAddToTimeline = () => {
    if (!selectedAsset) return;
    const clip: TimelineClip = {
      id: `clip-audio-${Date.now()}`,
      trackId: targetTrackId,
      sceneId: activeProject.scenes[0]?.id || 'global',
      label: selectedAsset.name,
      startTime: Number(playheadTime.toFixed(2)),
      duration: selectedAsset.duration || 2.0,
      assetId: selectedAsset.id,
      sfxPresetId: selectedAsset.metadata?.sfxPresetId,
      volume,
      fadeIn,
      fadeOut,
      color: targetTrackId === 'track-voice' ? '#f43f5e' : targetTrackId === 'track-music' ? '#8b5cf6' : '#14b8a6',
    };
    updateTracks((tracks) =>
      tracks.map((t) => (t.id === targetTrackId ? { ...t, clips: [...t.clips, clip] } : t)),
    );
    setStatusMsg(`Đã thêm "${selectedAsset.name}" vào ${targetTrackId} tại ${clip.startTime}s.`);
  };

  const handleImportSRT = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || activeProject.scenes.length === 0) return;
    const raw = await file.text();
    const blocks = raw.trim().split(/\r?\n\r?\n/);
    const firstScene = activeProject.scenes[0];

    const toSec = (ts: string) => {
      const m = ts.match(/(\d+):(\d+):(\d+)[,.](\d+)/);
      if (!m) return 0;
      return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
    };

    const parsedDlgs = blocks
      .map((blk, idx) => {
        const lines = blk.split(/\r?\n/).filter(Boolean);
        const timeLine = lines.find((l) => l.includes('-->'));
        if (!timeLine) return null;
        const [a, b] = timeLine.split('-->').map((s) => s.trim());
        const start = toSec(a);
        const end = toSec(b);
        const text = lines.slice(lines.indexOf(timeLine) + 1).join(' ');
        return {
          id: `srt-${Date.now()}-${idx}`,
          characterName: 'Phụ đề SRT',
          text,
          startTime: start,
          duration: Math.max(0.8, end - start),
          volume: 1,
          showBubble: true,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (parsedDlgs.length > 0) {
      updateScene(firstScene.id, (s) => ({ ...s, dialogues: parsedDlgs }));
      setStatusMsg(`Đã nhập ${parsedDlgs.length} dòng phụ đề SRT vào "${firstScene.name}".`);
    }
    e.target.value = '';
  };

  const handleExportSRT = () => {
    const lines: string[] = [];
    let counter = 1;
    let offset = 0;
    const fmt = (sec: number) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = Math.floor(sec % 60);
      const ms = Math.floor((sec % 1) * 1000);
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
    };

    for (const scene of activeProject.scenes) {
      for (const dlg of scene.dialogues) {
        lines.push(String(counter++));
        lines.push(`${fmt(offset + dlg.startTime)} --> ${fmt(offset + dlg.startTime + dlg.duration)}`);
        lines.push(`${dlg.characterName}: ${dlg.text}`);
        lines.push('');
      }
      offset += scene.duration;
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name.replace(/\s+/g, '_')}.srt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Audio Studio &amp; Subtitles (Web Audio API)</h1>
          <p className="text-xs text-slate-400 mt-1">
            Tải MP3/WAV, nghe thử hiệu ứng tổng hợp, xem dạng sóng (Waveform), chỉnh Volume / Fade In / Fade Out và quản lý phụ đề SRT.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 cursor-pointer hover:bg-slate-700">
            <Upload className="w-3.5 h-3.5" />
            <span>Nhập SRT</span>
            <input type="file" accept=".srt" className="hidden" onChange={handleImportSRT} />
          </label>
          <button
            type="button"
            onClick={handleExportSRT}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất SRT</span>
          </button>
          <label className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 cursor-pointer hover:bg-amber-400">
            <Music className="w-3.5 h-3.5" />
            <span>Tải MP3 / WAV</span>
            <input type="file" accept="audio/*" className="hidden" onChange={handleUploadAudio} />
          </label>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Audio Library */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#131823] p-4 space-y-2.5 max-h-[520px] overflow-y-auto">
          <div className="text-xs font-semibold text-slate-400">Thư viện Âm thanh &amp; SFX ({audioAssets.length})</div>
          {audioAssets.map((a) => (
            <div
              key={a.id}
              onClick={() => void handleSelectAndInspect(a)}
              className={`cursor-pointer rounded-lg border p-3 flex items-center justify-between gap-2 ${
                selectedAsset?.id === a.id
                  ? 'border-amber-500 bg-amber-500/10'
                  : 'border-slate-800 bg-[#0b0d12] hover:border-slate-700'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{a.name}</div>
                <div className="text-xs text-slate-500 font-mono">{a.duration || 2}s</div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void WebAudioEngine.previewAsset(a, volume);
                }}
                className="p-2 rounded-md bg-slate-800 text-amber-400 hover:bg-slate-700 shrink-0"
                title="Nghe thử"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Waveform & Mixer */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#131823] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400">Đang chọn</div>
              <div className="text-base font-bold text-white">{selectedAsset?.name || 'Chưa chọn'}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => selectedAsset && void WebAudioEngine.previewAsset(selectedAsset, volume)}
                className="flex items-center gap-1 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Phát</span>
              </button>
              <button
                type="button"
                onClick={() => WebAudioEngine.stopAll()}
                className="flex items-center gap-1 rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Dừng</span>
              </button>
            </div>
          </div>

          {/* Waveform Bars */}
          <div className="h-28 rounded-lg border border-slate-800 bg-[#0b0d12] px-3 flex items-center gap-0.5 overflow-hidden">
            {(waveformPeaks.length > 0 ? waveformPeaks : Array.from({ length: 48 }, () => 0.12)).map(
              (peak, idx) => (
                <div
                  key={idx}
                  style={{ height: `${Math.max(8, Math.round(peak * 95))}%` }}
                  className="flex-1 bg-amber-500/80 rounded-sm"
                />
              ),
            )}
          </div>

          {/* Mixer Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <label className="text-slate-400">
              Âm lượng ({Math.round(volume * 100)}%)
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full accent-amber-500 mt-1"
              />
            </label>
            <label className="text-slate-400">
              Fade In ({fadeIn}s)
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={fadeIn}
                onChange={(e) => setFadeIn(Number(e.target.value))}
                className="w-full accent-sky-500 mt-1"
              />
            </label>
            <label className="text-slate-400">
              Fade Out ({fadeOut}s)
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={fadeOut}
                onChange={(e) => setFadeOut(Number(e.target.value))}
                className="w-full accent-sky-500 mt-1"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Đặt vào Track:</span>
              <select
                value={targetTrackId}
                onChange={(e) => setTargetTrackId(e.target.value as typeof targetTrackId)}
                className="rounded border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-white"
              >
                <option value="track-voice">10. Voice / Dialogue</option>
                <option value="track-music">11. Music</option>
                <option value="track-sfx">12. Sound Effects</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleAddToTimeline}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Chèn vào Timeline ({playheadTime.toFixed(1)}s)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
