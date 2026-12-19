import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { WebAudioEngine } from '@/src/engines/audio-engine/WebAudioEngine';
import { HybridCompositor } from '@/src/engines/hybrid-compositor/HybridCompositor';
import { preloadScene2DImages } from '@/src/engines/renderer-2d/PixiStage2DEngine';
import type {
  AssetRecord,
  CharacterProfile,
  ExportConfig,
  ProjectData,
  SceneData,
} from '@/src/types/studio';

export interface ExportProgress {
  phase: 'preparing' | 'rendering' | 'muxing' | 'done' | 'cancelled' | 'error';
  percent: number;
  currentFrame: number;
  totalFrames: number;
  message: string;
}

function resolveSceneAtProjectTime(
  scenes: SceneData[],
  t: number,
): { scene: SceneData; localTime: number } | null {
  let cursor = 0;
  for (const s of scenes) {
    const dur = Math.max(0.5, s.duration);
    if (t <= cursor + dur || s === scenes[scenes.length - 1]) {
      return { scene: s, localTime: Math.max(0, Math.min(dur, t - cursor)) };
    }
    cursor += dur;
  }
  return null;
}

export async function exportProjectVideo(
  project: ProjectData,
  characters: CharacterProfile[],
  assets: AssetRecord[],
  config: ExportConfig,
  onProgress: (p: ExportProgress) => void,
  abortSignal: AbortSignal,
): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  // Ensure even dimensions for video codecs
  const width = config.width % 2 === 0 ? config.width : config.width - 1;
  const height = config.height % 2 === 0 ? config.height : config.height - 1;

  if (width > 8192 || height > 8192 || width * height > 15_000_000) {
    throw new Error('Độ phân giải vượt quá giới hạn bộ nhớ an toàn (tối đa 8192px và < 15 triệu pixels).');
  }

  const totalDuration = Math.max(
    1,
    project.scenes.reduce((acc, s) => acc + Math.max(0.5, s.duration), 0),
  );
  const fps = config.fps;
  const totalFrames = Math.ceil(totalDuration * fps);

  onProgress({
    phase: 'preparing',
    percent: 4,
    currentFrame: 0,
    totalFrames,
    message: 'Đang nạp hình ảnh, font chữ và trộn âm thanh...',
  });

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  for (const scene of project.scenes) {
    await preloadScene2DImages(scene, assets, characters);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const compositor = new HybridCompositor();

  try {
    // 1. PNG Frame Snapshot Export
    if (config.format === 'png-frame') {
      const resolved = resolveSceneAtProjectTime(project.scenes, 0);
      if (resolved) {
        await compositor.compositeSceneFrame(
          canvas,
          resolved.scene,
          resolved.localTime,
          assets,
          characters,
          { renderSubtitles: config.includeSubtitles },
        );
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không thể xuất ảnh PNG.'))), 'image/png');
      });
      onProgress({
        phase: 'done',
        percent: 100,
        currentFrame: 1,
        totalFrames: 1,
        message: 'Đã xuất ảnh PNG phân cảnh thành công.',
      });
      return {
        blob,
        filename: `${project.name.replace(/\s+/g, '_')}_frame.png`,
        mimeType: 'image/png',
      };
    }

    // Mix offline audio if requested
    let mixedAudio: AudioBuffer | null = null;
    if (config.includeAudio) {
      try {
        mixedAudio = await WebAudioEngine.renderOfflineMix(totalDuration, project.tracks, assets, 44100);
      } catch {
        mixedAudio = null;
      }
    }

    // 2. MP4 H.264 via WebCodecs + mp4-muxer (preferred)
    if (config.format === 'mp4') {
      if (typeof VideoEncoder === 'undefined') {
        throw new Error('Trình duyệt không hỗ trợ WebCodecs VideoEncoder. Vui lòng chọn định dạng WebM.');
      }

      const codecConfig: VideoEncoderConfig = {
        codec: 'avc1.42E01E',
        width,
        height,
        bitrate: width >= 1920 ? 6_000_000 : 3_000_000,
        framerate: fps,
      };
      const support = await VideoEncoder.isConfigSupported(codecConfig);
      if (!support.supported) {
        throw new Error('Thiết bị không hỗ trợ mã hóa H.264 ở cấu hình này. Hãy chuyển sang WebM hoặc giảm độ phân giải.');
      }

      const muxer = new Muxer({
        target: new ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width,
          height,
        },
        fastStart: 'in-memory',
      });

      const encoder = new VideoEncoder({
        output: (chunk, meta) => {
          muxer.addVideoChunk(chunk, meta);
        },
        error: (err) => {
          console.error('VideoEncoder error:', err);
        },
      });
      encoder.configure(codecConfig);

      for (let frame = 0; frame < totalFrames; frame++) {
        if (abortSignal.aborted) {
          encoder.close();
          throw new Error('CANCELLED');
        }
        const t = frame / fps;
        const resolved = resolveSceneAtProjectTime(project.scenes, t);
        if (resolved) {
          await compositor.compositeSceneFrame(
            canvas,
            resolved.scene,
            resolved.localTime,
            assets,
            characters,
            { renderSubtitles: config.includeSubtitles },
          );
        }

        const timestampUs = Math.round((frame / fps) * 1_000_000);
        const durationUs = Math.round((1 / fps) * 1_000_000);
        const videoFrame = new VideoFrame(canvas, {
          timestamp: timestampUs,
          duration: durationUs,
        });
        encoder.encode(videoFrame, { keyFrame: frame % (fps * 2) === 0 });
        videoFrame.close();

        if (frame % 3 === 0 || frame === totalFrames - 1) {
          onProgress({
            phase: 'rendering',
            percent: Math.round(5 + (frame / totalFrames) * 85),
            currentFrame: frame + 1,
            totalFrames,
            message: `Đang kết xuất khung hình ${frame + 1}/${totalFrames} (MP4 H.264)...`,
          });
          // Yield to keep UI responsive
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      onProgress({
        phase: 'muxing',
        percent: 94,
        currentFrame: totalFrames,
        totalFrames,
        message: 'Đang đóng gói tệp MP4...',
      });
      await encoder.flush();
      encoder.close();
      muxer.finalize();

      const { buffer } = muxer.target as ArrayBufferTarget;
      const blob = new Blob([buffer], { type: 'video/mp4' });
      onProgress({
        phase: 'done',
        percent: 100,
        currentFrame: totalFrames,
        totalFrames,
        message: mixedAudio
          ? 'Đã xuất MP4 H.264 hoàn tất (Lưu ý: WebM hỗ trợ kèm audio trực tiếp trên mọi trình duyệt).'
          : 'Đã xuất video MP4 H.264 hoàn tất.',
      });

      return {
        blob,
        filename: `${project.name.replace(/\s+/g, '_')}.mp4`,
        mimeType: 'video/mp4',
      };
    }

    // 3. WebM via MediaRecorder (never renames WebM to MP4!)
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : 'video/webm';

    const stream = canvas.captureStream(fps);

    // Attach mixed audio stream if available
    let audioCtx: AudioContext | null = null;
    if (mixedAudio) {
      try {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        const src = audioCtx.createBufferSource();
        src.buffer = mixedAudio;
        src.connect(dest);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        src.start();
      } catch {
        // Proceed without audio track if browser blocks headless audio stream
      }
    }

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: width >= 1920 ? 5_000_000 : 2_500_000,
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mimeType }));
      };
    });

    recorder.start(250);

    const frameIntervalMs = 1000 / fps;
    for (let frame = 0; frame < totalFrames; frame++) {
      if (abortSignal.aborted) {
        recorder.stop();
        if (audioCtx) void audioCtx.close();
        throw new Error('CANCELLED');
      }
      const t = frame / fps;
      const resolved = resolveSceneAtProjectTime(project.scenes, t);
      if (resolved) {
        await compositor.compositeSceneFrame(
          canvas,
          resolved.scene,
          resolved.localTime,
          assets,
          characters,
          { renderSubtitles: config.includeSubtitles },
        );
      }
      onProgress({
        phase: 'rendering',
        percent: Math.round(5 + (frame / totalFrames) * 90),
        currentFrame: frame + 1,
        totalFrames,
        message: `Đang ghi hình khung ${frame + 1}/${totalFrames} (WebM)...`,
      });
      await new Promise((r) => setTimeout(r, Math.max(12, frameIntervalMs * 0.85)));
    }

    recorder.stop();
    const blob = await donePromise;
    if (audioCtx) void audioCtx.close();

    onProgress({
      phase: 'done',
      percent: 100,
      currentFrame: totalFrames,
      totalFrames,
      message: 'Đã xuất video WebM hoàn tất.',
    });

    return {
      blob,
      filename: `${project.name.replace(/\s+/g, '_')}.webm`,
      mimeType,
    };
  } finally {
    compositor.dispose();
  }
}
