import type {
  AssetRecord,
  CharacterProfile,
  ExportConfig,
  ProjectData,
  ValidationIssue,
} from '@/src/types/studio';

export async function validateProjectForExport(
  project: ProjectData,
  characters: CharacterProfile[],
  assets: AssetRecord[],
  exportConfig: ExportConfig,
): Promise<ValidationIssue[]> {
  const issues: ValidationIssue[] = [];

  if (project.scenes.length === 0) {
    issues.push({
      id: 'val-no-scenes',
      severity: 'error',
      code: 'ZERO_DURATION',
      message: 'Dự án chưa có phân cảnh nào để xuất phim.',
      fixHint: 'Hãy tạo ít nhất 1 phân cảnh trong Automatic Scene Creator hoặc Script Studio.',
      targetModule: 'scene-creator',
    });
    return issues;
  }

  for (const scene of project.scenes) {
    if (scene.duration <= 0) {
      issues.push({
        id: `val-zero-dur-${scene.id}`,
        severity: 'error',
        code: 'ZERO_DURATION',
        sceneId: scene.id,
        sceneName: scene.name,
        message: `Phân cảnh "${scene.name}" có thời lượng bằng 0 giây.`,
        fixHint: 'Điều chỉnh thời lượng phân cảnh tối thiểu 1 giây trong Scene Editor.',
        targetModule: 'scene-editor' as unknown as ValidationIssue['targetModule'],
      });
    }

    if (!scene.backgroundAssetId) {
      issues.push({
        id: `val-missing-bg-${scene.id}`,
        severity: 'warning',
        code: 'MISSING_BACKGROUND',
        sceneId: scene.id,
        sceneName: scene.name,
        message: `Phân cảnh "${scene.name}" chưa có ảnh bối cảnh (đang dùng nền trơn).`,
        fixHint: 'Mở Background Studio hoặc Scene Creator để chọn hoặc tải bối cảnh.',
        targetModule: 'background-studio',
      });
    }

    const sceneChars = scene.objects.filter((o) => o.kind === 'character');
    if (sceneChars.length === 0) {
      issues.push({
        id: `val-missing-char-${scene.id}`,
        severity: 'warning',
        code: 'MISSING_CHARACTER',
        sceneId: scene.id,
        sceneName: scene.name,
        message: `Phân cảnh "${scene.name}" chưa có nhân vật nào trên sân khấu.`,
        fixHint: 'Thêm nhân vật từ Character Studio vào phân cảnh.',
        targetModule: 'character-studio',
      });
    }

    for (const obj of scene.objects) {
      // Check outside frame in 1920x1080 virtual stage space
      if (obj.dimension === '2d' && (obj.x < -400 || obj.x > 2320 || obj.y < -300 || obj.y > 1380)) {
        issues.push({
          id: `val-outside-${obj.id}`,
          severity: 'warning',
          code: 'OBJECT_OUTSIDE_FRAME',
          sceneId: scene.id,
          sceneName: scene.name,
          message: `Đối tượng "${obj.name}" trong "${scene.name}" đang nằm ngoài khung hình.`,
          fixHint: 'Đặt lại vị trí X/Y của đối tượng vào vùng hiển thị (0–1920, 0–1080).',
          targetModule: 'animation-2d',
        });
      }

      if (obj.kind === 'character' && obj.characterId) {
        const char = characters.find((c) => c.id === obj.characterId);
        if (!char) {
          issues.push({
            id: `val-char-missing-${obj.id}`,
            severity: 'error',
            code: 'MISSING_CHARACTER',
            sceneId: scene.id,
            sceneName: scene.name,
            message: `Không tìm thấy dữ liệu nhân vật "${obj.name}" trong thư viện.`,
            fixHint: 'Kiểm tra Character Library hoặc gán lại nhân vật.',
            targetModule: 'character-studio',
          });
        } else if (obj.dimension === '3d' && char.model3DAssetId) {
          const modelAsset = assets.find((a) => a.id === char.model3DAssetId);
          if (!modelAsset) {
            issues.push({
              id: `val-model-missing-${obj.id}`,
              severity: 'error',
              code: 'INVALID_MODEL',
              sceneId: scene.id,
              sceneName: scene.name,
              message: `Mô hình 3D của "${char.name}" bị thiếu dữ liệu tệp.`,
              fixHint: 'Nhập lại tệp GLB/GLTF/VRM trong Character Studio.',
              targetModule: 'character-studio',
            });
          } else if (
            obj.actionIds.length > 0 &&
            !obj.actionIds.every((id) => id === 'idle') &&
            modelAsset.metadata?.hasSkeleton === false
          ) {
            issues.push({
              id: `val-no-skel-${obj.id}`,
              severity: 'warning',
              code: 'MISSING_SKELETON',
              sceneId: scene.id,
              sceneName: scene.name,
              message: `Mô hình 3D "${char.name}" không có Skeleton nên chỉ di chuyển tổng thể (không phát được khớp xương).`,
              fixHint: 'Nhập mô hình GLB đã được rig xương để phát Animation Clips đầy đủ.',
              targetModule: 'character-studio',
            });
          }
        }
      }

      if (obj.kind === 'prop' && obj.assetId && !assets.some((a) => a.id === obj.assetId)) {
        issues.push({
          id: `val-prop-missing-${obj.id}`,
          severity: 'warning',
          code: 'MISSING_PROPS',
          sceneId: scene.id,
          sceneName: scene.name,
          message: `Đạo cụ "${obj.name}" không tìm thấy trong Asset Library.`,
          fixHint: 'Tải lại đạo cụ hoặc thay thế trong Asset Library.',
          targetModule: 'asset-library',
        });
      }
    }

    for (const dlg of scene.dialogues) {
      if (!dlg.audioAssetId && dlg.text.trim()) {
        issues.push({
          id: `val-missing-audio-${dlg.id}`,
          severity: 'warning',
          code: 'MISSING_AUDIO',
          sceneId: scene.id,
          sceneName: scene.name,
          message: `Lời thoại "${dlg.text.slice(0, 32)}..." chưa có file ghi âm (sẽ hiển thị dạng phụ đề).`,
          fixHint: 'Tải file MP3/WAV lồng tiếng trong Audio Studio nếu muốn có tiếng nói.',
          targetModule: 'audio-studio',
        });
      }
    }
  }

  // Timeline conflict detection on same track for non-overlapping audio or camera
  for (const track of project.tracks) {
    if (track.type === 'camera' || track.type === 'background') {
      const sorted = [...track.clips].sort((a, b) => a.startTime - b.startTime);
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].startTime < sorted[i - 1].startTime + sorted[i - 1].duration - 0.05) {
          issues.push({
            id: `val-tl-conflict-${sorted[i].id}`,
            severity: 'warning',
            code: 'TIMELINE_CONFLICT',
            message: `Xung đột thời gian trên track ${track.name}: "${sorted[i].label}" chồng lấn với "${sorted[i - 1].label}".`,
            fixHint: 'Kéo tách các clip trên Timeline Editor để tránh chồng lấn.',
            targetModule: 'timeline-editor',
          });
        }
      }
    }
  }

  // Canvas & Memory check (Master Prompt Section XXI)
  const totalPixels = exportConfig.width * exportConfig.height;
  if (exportConfig.width > 8192 || exportConfig.height > 8192 || totalPixels > 15_000_000) {
    issues.push({
      id: 'val-memory-res',
      severity: 'error',
      code: 'INSUFFICIENT_MEMORY',
      message: `Độ phân giải ${exportConfig.width}x${exportConfig.height} (${totalPixels.toLocaleString()} px) vượt giới hạn an toàn 15,000,000 px / 8192 px.`,
      fixHint: 'Giảm độ phân giải xuống 1080p hoặc 720p trước khi xuất.',
      targetModule: 'video-export',
    });
  }

  // Codec check
  if (exportConfig.format === 'mp4') {
    const hasWebCodecs = typeof VideoEncoder !== 'undefined';
    if (!hasWebCodecs) {
      issues.push({
        id: 'val-codec-mp4',
        severity: 'warning',
        code: 'UNSUPPORTED_CODEC',
        message: 'Trình duyệt hiện tại chưa hỗ trợ WebCodecs VideoEncoder cho xuất MP4 H.264 trực tiếp.',
        fixHint: 'Hãy chuyển định dạng xuất sang WebM (MediaRecorder) hoặc cập nhật trình duyệt Chromium.',
        targetModule: 'video-export',
      });
    } else {
      try {
        const support = await VideoEncoder.isConfigSupported({
          codec: 'avc1.42E01E',
          width: exportConfig.width % 2 === 0 ? exportConfig.width : exportConfig.width - 1,
          height: exportConfig.height % 2 === 0 ? exportConfig.height : exportConfig.height - 1,
          bitrate: 4_000_000,
          framerate: exportConfig.fps,
        });
        if (!support.supported) {
          issues.push({
            id: 'val-codec-h264',
            severity: 'warning',
            code: 'UNSUPPORTED_CODEC',
            message: `Thiết bị không hỗ trợ mã hóa phần cứng H.264 ở ${exportConfig.width}x${exportConfig.height}.`,
            fixHint: 'Chọn độ phân giải 720p/1080p hoặc dùng định dạng WebM.',
            targetModule: 'video-export',
          });
        }
      } catch {
        // Ignore probe errors
      }
    }
  }

  return issues;
}
