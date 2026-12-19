import type { AssetRecord, TimelineTrack } from '@/src/types/studio';

class WebAudioEngineImpl {
  private ctx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private activeSources: Array<{ source: AudioBufferSourceNode; gain: GainNode }> = [];

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  async getBufferForAsset(asset: AssetRecord): Promise<AudioBuffer | null> {
    if (this.bufferCache.has(asset.id)) {
      return this.bufferCache.get(asset.id)!;
    }

    const ctx = this.ensureContext();
    if (asset.metadata?.sfxPresetId) {
      const buf = this.synthesizeSfxBuffer(ctx, asset.metadata.sfxPresetId, asset.duration || 2);
      this.bufferCache.set(asset.id, buf);
      return buf;
    }

    if (asset.blob) {
      const arr = await asset.blob.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr.slice(0));
      this.bufferCache.set(asset.id, decoded);
      return decoded;
    }

    return null;
  }

  synthesizeSfxBuffer(
    ctx: BaseAudioContext,
    presetId: string,
    durationSec = 2.0,
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(2, length, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      let sample = 0;

      switch (presetId) {
        case 'footsteps': {
          const stepPeriod = 0.45;
          const phase = t % stepPeriod;
          if (phase < 0.09) {
            const env = Math.exp(-phase * 48);
            const thud = Math.sin(2 * Math.PI * 110 * phase) * 0.6;
            const grit = (Math.random() * 2 - 1) * 0.35;
            sample = (thud + grit) * env;
          }
          break;
        }
        case 'door_open': {
          const env = Math.exp(-t * 3.2);
          const creak = Math.sin(2 * Math.PI * (240 + t * 90) * t) * 0.25;
          const click = t < 0.06 ? (Math.random() * 2 - 1) * Math.exp(-t * 60) * 0.7 : 0;
          sample = creak * env + click;
          break;
        }
        case 'door_close': {
          const slam = t < 0.18 ? Math.sin(2 * Math.PI * 75 * t) * Math.exp(-t * 28) : 0;
          const latch = t > 0.05 && t < 0.12 ? (Math.random() * 2 - 1) * 0.4 : 0;
          sample = slam * 0.9 + latch;
          break;
        }
        case 'wind': {
          const lfo = 0.4 + 0.35 * Math.sin(2 * Math.PI * 0.35 * t);
          const noise = Math.random() * 2 - 1;
          const prev = i > 0 ? left[i - 1] : 0;
          sample = prev * 0.94 + noise * 0.06 * lfo;
          break;
        }
        case 'rain': {
          const noise = (Math.random() * 2 - 1) * 0.18;
          const drop = Math.random() < 0.002 ? Math.sin(2 * Math.PI * 1200 * t) * 0.25 : 0;
          sample = noise + drop;
          break;
        }
        case 'birds': {
          const chirpCycle = t % 0.85;
          if (chirpCycle < 0.22) {
            const freq = 2200 + Math.sin(chirpCycle * 45) * 650;
            const env = Math.sin((chirpCycle / 0.22) * Math.PI);
            sample = Math.sin(2 * Math.PI * freq * t) * env * 0.25;
          }
          break;
        }
        case 'applause': {
          const env = Math.sin(Math.min(1, t / durationSec) * Math.PI);
          const clapBurst = Math.sin(t * 28) > 0.2 ? 1 : 0.4;
          sample = (Math.random() * 2 - 1) * 0.35 * env * clapBurst;
          break;
        }
        case 'explosion': {
          const env = Math.exp(-t * 3.8);
          const sub = Math.sin(2 * Math.PI * 52 * t) * 0.65;
          const noise = (Math.random() * 2 - 1) * 0.7;
          sample = (sub + noise) * env;
          break;
        }
        case 'magic': {
          const notes = [523.25, 659.25, 783.99, 1046.5];
          const noteIdx = Math.min(notes.length - 1, Math.floor((t / durationSec) * notes.length));
          const freq = notes[noteIdx];
          const env = Math.exp(-((t % (durationSec / notes.length)) * 4));
          sample =
            (Math.sin(2 * Math.PI * freq * t) * 0.3 +
              Math.sin(2 * Math.PI * freq * 2 * t) * 0.12) *
            env;
          break;
        }
        case 'bgm_warm': {
          const chordFreqs = [261.63, 329.63, 392.0, 493.88];
          const env = Math.min(1, t * 1.5) * Math.min(1, (durationSec - t) * 1.5);
          let sum = 0;
          for (const f of chordFreqs) {
            sum += Math.sin(2 * Math.PI * f * t) * 0.08;
          }
          sample = sum * Math.max(0, env);
          break;
        }
        default: {
          sample = Math.sin(2 * Math.PI * 440 * t) * Math.exp(-t * 3) * 0.25;
        }
      }

      left[i] = Math.max(-1, Math.min(1, sample));
      right[i] = Math.max(-1, Math.min(1, sample));
    }

    return buffer;
  }

  extractWaveformPeaks(buffer: AudioBuffer, bars = 80): number[] {
    const channel = buffer.getChannelData(0);
    const step = Math.max(1, Math.floor(channel.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      let max = 0;
      const start = i * step;
      const end = Math.min(channel.length, start + step);
      for (let j = start; j < end; j++) {
        const v = Math.abs(channel[j]);
        if (v > max) max = v;
      }
      peaks.push(max);
    }
    return peaks;
  }

  async previewAsset(asset: AssetRecord, volume = 0.8): Promise<void> {
    this.stopAll();
    const buf = await this.getBufferForAsset(asset);
    if (!buf) return;
    const ctx = this.ensureContext();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.activeSources.push({ source: src, gain });
    src.onended = () => {
      this.activeSources = this.activeSources.filter((s) => s.source !== src);
    };
  }

  async playTimelineFrom(
    startTimeSec: number,
    tracks: TimelineTrack[],
    assets: AssetRecord[],
  ): Promise<void> {
    this.stopAll();
    const ctx = this.ensureContext();
    const audioTracks = tracks.filter(
      (t) =>
        !t.muted &&
        (t.type === 'voice' || t.type === 'music' || t.type === 'sfx'),
    );

    const now = ctx.currentTime;
    for (const track of audioTracks) {
      for (const clip of track.clips) {
        const clipEnd = clip.startTime + clip.duration;
        if (clipEnd <= startTimeSec) continue;

        let asset = clip.assetId ? assets.find((a) => a.id === clip.assetId) : undefined;
        if (!asset && clip.sfxPresetId) {
          asset = assets.find((a) => a.metadata?.sfxPresetId === clip.sfxPresetId);
        }
        if (!asset) continue;

        const buffer = await this.getBufferForAsset(asset);
        if (!buffer) continue;

        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const gain = ctx.createGain();
        const targetVol = clip.volume ?? 0.8;
        const delay = Math.max(0, clip.startTime - startTimeSec);
        const offset = Math.max(0, startTimeSec - clip.startTime) + (clip.trimStart || 0);
        const playDur = Math.max(0.05, Math.min(clip.duration - Math.max(0, startTimeSec - clip.startTime), buffer.duration - offset));

        const startAt = now + delay;
        const fadeIn = Math.min(clip.fadeIn || 0, playDur * 0.4);
        const fadeOut = Math.min(clip.fadeOut || 0, playDur * 0.4);

        if (fadeIn > 0) {
          gain.gain.setValueAtTime(0.001, startAt);
          gain.gain.linearRampToValueAtTime(targetVol, startAt + fadeIn);
        } else {
          gain.gain.setValueAtTime(targetVol, startAt);
        }
        if (fadeOut > 0) {
          gain.gain.setValueAtTime(targetVol, startAt + Math.max(0, playDur - fadeOut));
          gain.gain.linearRampToValueAtTime(0.001, startAt + playDur);
        }

        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(startAt, offset, playDur);
        this.activeSources.push({ source: src, gain });
      }
    }
  }

  async renderOfflineMix(
    totalDuration: number,
    tracks: TimelineTrack[],
    assets: AssetRecord[],
    sampleRate = 44100,
  ): Promise<AudioBuffer | null> {
    const audioTracks = tracks.filter(
      (t) => !t.muted && (t.type === 'voice' || t.type === 'music' || t.type === 'sfx'),
    );
    const hasClips = audioTracks.some((t) => t.clips.length > 0);
    if (!hasClips || totalDuration <= 0) return null;

    const length = Math.ceil(totalDuration * sampleRate);
    const offline = new OfflineAudioContext(2, length, sampleRate);

    for (const track of audioTracks) {
      for (const clip of track.clips) {
        let asset = clip.assetId ? assets.find((a) => a.id === clip.assetId) : undefined;
        if (!asset && clip.sfxPresetId) {
          asset = assets.find((a) => a.metadata?.sfxPresetId === clip.sfxPresetId);
        }
        if (!asset) continue;

        let buf: AudioBuffer | null = null;
        if (asset.metadata?.sfxPresetId) {
          buf = this.synthesizeSfxBuffer(offline, asset.metadata.sfxPresetId, asset.duration || clip.duration);
        } else if (asset.blob) {
          const ab = await asset.blob.arrayBuffer();
          buf = await offline.decodeAudioData(ab.slice(0));
        }
        if (!buf) continue;

        const src = offline.createBufferSource();
        src.buffer = buf;
        const gain = offline.createGain();
        const vol = clip.volume ?? 0.8;
        const startAt = Math.max(0, clip.startTime);
        const dur = Math.min(clip.duration, Math.max(0.05, totalDuration - startAt));

        gain.gain.setValueAtTime(vol, startAt);
        src.connect(gain);
        gain.connect(offline.destination);
        src.start(startAt, clip.trimStart || 0, Math.min(dur, buf.duration));
      }
    }

    return offline.startRendering();
  }

  stopAll(): void {
    for (const item of this.activeSources) {
      try {
        item.source.stop();
        item.source.disconnect();
        item.gain.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeSources = [];
  }

  dispose(): void {
    this.stopAll();
    this.bufferCache.clear();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
  }
}

export const WebAudioEngine = new WebAudioEngineImpl();
