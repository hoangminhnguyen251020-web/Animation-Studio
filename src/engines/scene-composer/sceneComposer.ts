import type {
  AssetRecord,
  CharacterProfile,
  DialogueEntry,
  MovieType,
  PromptParseResult,
  SceneData,
  SceneLightingConfig,
  SceneObjectInstance,
  TimelineClip,
  TimelineTrack,
} from '@/src/types/studio';

function makeLighting(mood: SceneLightingConfig['mood']): SceneLightingConfig {
  switch (mood) {
    case 'night':
      return {
        ambientIntensity: 0.45,
        ambientColor: '#3b4d7a',
        keyIntensity: 0.9,
        keyColor: '#93c5fd',
        rimIntensity: 0.7,
        rimColor: '#60a5fa',
        mood,
      };
    case 'sunset':
      return {
        ambientIntensity: 0.55,
        ambientColor: '#fdba74',
        keyIntensity: 1.3,
        keyColor: '#fb923c',
        rimIntensity: 0.8,
        rimColor: '#f59e0b',
        mood,
      };
    case 'dramatic':
      return {
        ambientIntensity: 0.3,
        ambientColor: '#1e293b',
        keyIntensity: 1.5,
        keyColor: '#f8fafc',
        rimIntensity: 1.0,
        rimColor: '#38bdf8',
        mood,
      };
    default:
      return {
        ambientIntensity: 0.65,
        ambientColor: '#e2e8f0',
        keyIntensity: 1.25,
        keyColor: '#fffbeb',
        rimIntensity: 0.6,
        rimColor: '#bae6fd',
        mood: 'daylight',
      };
  }
}

export interface ComposeSceneInput {
  sceneId?: string;
  order: number;
  sceneName: string;
  mode: MovieType;
  parseResult: PromptParseResult;
  characters: CharacterProfile[];
  assets: AssetRecord[];
  overrideCharacterIds?: string[];
  overrideBackgroundAssetId?: string;
  overridePropAssetIds?: string[];
  overrideExpressionId?: string;
  overridePoseId?: string;
  overrideDuration?: number;
}

export function composeSceneFromPrompt(input: ComposeSceneInput): {
  scene: SceneData;
  generatedClips: TimelineClip[];
} {
  const {
    order,
    sceneName,
    mode,
    parseResult,
    characters,
    assets,
    overrideCharacterIds,
    overrideBackgroundAssetId,
    overridePropAssetIds,
    overrideExpressionId,
    overridePoseId,
    overrideDuration,
  } = input;

  const sceneId = input.sceneId || `scene-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const duration = Math.max(2, overrideDuration ?? parseResult.estimatedDuration);

  // Determine characters to place
  const selectedCharIds =
    overrideCharacterIds && overrideCharacterIds.length > 0
      ? overrideCharacterIds
      : parseResult.detectedCharacters
          .map((c) => c.matchedCharacterId)
          .filter((id): id is string => Boolean(id));

  const expressionId =
    overrideExpressionId ||
    parseResult.detectedExpressions.find((e) => !e.negated)?.expressionId ||
    parseResult.detectedExpressions[0]?.expressionId ||
    'neutral';

  const poseId =
    overridePoseId ||
    parseResult.detectedPoses[0]?.poseId ||
    parseResult.actionSequence[0]?.startPose ||
    'standing';

  const objects: SceneObjectInstance[] = [];
  const generatedClips: TimelineClip[] = [];

  // Background
  const bgAssetId =
    overrideBackgroundAssetId ??
    parseResult.detectedBackground?.matchedAssetId ??
    assets.find((a) => a.kind === 'background')?.id;

  if (bgAssetId) {
    const bgAsset = assets.find((a) => a.id === bgAssetId);
    generatedClips.push({
      id: `clip-bg-${sceneId}`,
      trackId: 'track-background',
      sceneId,
      label: bgAsset?.name || 'Bối cảnh',
      startTime: 0,
      duration,
      assetId: bgAssetId,
      color: '#334155',
    });
  }

  // Place Props first (lower layerOrder)
  const propIds =
    overridePropAssetIds && overridePropAssetIds.length > 0
      ? overridePropAssetIds
      : parseResult.detectedProps
          .map((p) => p.matchedAssetId)
          .filter((id): id is string => Boolean(id));

  propIds.forEach((propId, idx) => {
    const asset = assets.find((a) => a.id === propId);
    if (!asset) return;
    const isTable = propId.includes('table') || asset.name.toLowerCase().includes('bàn');
    const isGift = propId.includes('gift') || asset.name.toLowerCase().includes('quà');
    const propX = isTable || isGift ? 1280 : 420 + idx * 260;
    const propY = isGift ? 640 : 730;
    const objId = `obj-prop-${sceneId}-${idx}`;

    objects.push({
      id: objId,
      name: asset.name,
      kind: 'prop',
      dimension: mode === '3d' ? '3d' : '2d',
      assetId: propId,
      x: propX,
      y: propY,
      z: isGift ? 0.2 : 0,
      rotation: 0,
      rotationX: 0,
      rotationZ: 0,
      scaleX: isGift ? 0.75 : 1,
      scaleY: isGift ? 0.75 : 1,
      scaleZ: 1,
      opacity: 1,
      layerOrder: isGift ? 2 : 1,
      locked: false,
      visible: true,
      expressionId: 'neutral',
      expressionIntensity: 0.5,
      poseId: 'standing',
      actionIds: [],
      animationSpeed: 1,
      loopAnimation: false,
      keyframes: [],
    });

    generatedClips.push({
      id: `clip-prop-${objId}`,
      trackId: 'track-props',
      sceneId,
      label: asset.name,
      startTime: 0,
      duration,
      targetObjectId: objId,
      assetId: propId,
      color: '#0284c7',
    });
  });

  // Place Characters
  selectedCharIds.forEach((charId, idx) => {
    const char = characters.find((c) => c.id === charId);
    if (!char) return;
    const objId = `obj-char-${sceneId}-${idx}`;
    const dim: '2d' | '3d' =
      mode === '2d' ? '2d' : mode === '3d' ? '3d' : char.type === '3d' ? '3d' : '2d';

    const startX = parseResult.actionSequence.some((a) => a.actionId === 'walk' || a.actionId === 'run')
      ? 420 + idx * 180
      : 780 + idx * 240;

    // Build motion keyframes from action sequence
    const keyframes = [];
    let currentX = startX;
    for (const step of parseResult.actionSequence) {
      if (step.actionId === 'walk') {
        keyframes.push({
          id: `kf-${objId}-${step.id}-0`,
          time: step.startTime,
          property: 'x' as const,
          value: currentX,
          easing: 'power1.inOut' as const,
        });
        currentX += 240;
        keyframes.push({
          id: `kf-${objId}-${step.id}-1`,
          time: step.startTime + step.duration,
          property: 'x' as const,
          value: Math.min(1560, currentX),
          easing: 'power1.inOut' as const,
        });
      } else if (step.actionId === 'run') {
        keyframes.push({
          id: `kf-${objId}-${step.id}-0`,
          time: step.startTime,
          property: 'x' as const,
          value: currentX,
          easing: 'power2.out' as const,
        });
        currentX += 360;
        keyframes.push({
          id: `kf-${objId}-${step.id}-1`,
          time: step.startTime + step.duration,
          property: 'x' as const,
          value: Math.min(1620, currentX),
          easing: 'power2.out' as const,
        });
      }
    }

    objects.push({
      id: objId,
      name: char.name,
      kind: 'character',
      dimension: dim,
      characterId: char.id,
      assetId: char.originalImageAssetId || char.model3DAssetId,
      x: startX,
      y: 650,
      z: idx * 1.4,
      rotation: 0,
      rotationX: 0,
      rotationZ: 0,
      scaleX: char.bodyProportions.widthScale || 1,
      scaleY: char.bodyProportions.heightScale || 1,
      scaleZ: 1,
      opacity: 1,
      layerOrder: 10 + idx,
      locked: false,
      visible: true,
      expressionId,
      expressionIntensity: 0.85,
      poseId,
      actionIds: parseResult.actionSequence.map((s) => s.actionId),
      animationSpeed: 1,
      loopAnimation: parseResult.actionSequence.length === 1 && parseResult.actionSequence[0].actionId === 'idle',
      keyframes,
    });

    generatedClips.push({
      id: `clip-char-${objId}`,
      trackId: 'track-character',
      sceneId,
      label: char.name,
      startTime: 0,
      duration,
      targetObjectId: objId,
      color: '#f59e0b',
    });

    generatedClips.push({
      id: `clip-expr-${objId}`,
      trackId: 'track-expression',
      sceneId,
      label: `Biểu cảm: ${expressionId}`,
      startTime: 0,
      duration,
      targetObjectId: objId,
      expressionId,
      color: '#ec4899',
    });

    for (const step of parseResult.actionSequence) {
      generatedClips.push({
        id: `clip-act-${objId}-${step.id}`,
        trackId: 'track-action',
        sceneId,
        label: step.label,
        startTime: step.startTime,
        duration: step.duration,
        targetObjectId: objId,
        actionId: step.actionId,
        poseId: step.endPose,
        color: '#10b981',
      });
    }
  });

  // Dialogues & Subtitles
  const dialogues: DialogueEntry[] = [];
  let dlgCursor = 0.4;
  parseResult.dialogues.forEach((d, idx) => {
    const dur = Math.max(2.2, Math.min(duration - dlgCursor, d.text.length * 0.085));
    const matchedChar = characters.find(
      (c) => c.name.toLowerCase() === d.speaker.toLowerCase(),
    );
    const entry: DialogueEntry = {
      id: `dlg-${sceneId}-${idx}`,
      characterId: matchedChar?.id || selectedCharIds[0],
      characterName: d.speaker,
      text: d.text,
      startTime: Number(dlgCursor.toFixed(2)),
      duration: Number(dur.toFixed(2)),
      volume: 1,
      showBubble: true,
    };
    dialogues.push(entry);

    generatedClips.push({
      id: `clip-sub-${entry.id}`,
      trackId: 'track-subtitles',
      sceneId,
      label: `${d.speaker}: "${d.text}"`,
      startTime: entry.startTime,
      duration: entry.duration,
      subtitleText: `${d.speaker}: ${d.text}`,
      color: '#6366f1',
    });

    dlgCursor += dur + 0.3;
  });

  // Suggested SFX clips
  parseResult.suggestedSfx.forEach((sfx, idx) => {
    const sfxAsset = assets.find((a) => a.metadata?.sfxPresetId === sfx.sfxPresetId);
    generatedClips.push({
      id: `clip-sfx-${sceneId}-${idx}`,
      trackId: 'track-sfx',
      sceneId,
      label: sfx.label,
      startTime: Number((idx * 0.8).toFixed(2)),
      duration: sfxAsset?.duration || 1.5,
      assetId: sfxAsset?.id,
      sfxPresetId: sfx.sfxPresetId,
      volume: 0.75,
      fadeIn: 0.1,
      fadeOut: 0.2,
      color: '#14b8a6',
    });
  });

  // Camera Track
  generatedClips.push({
    id: `clip-cam-${sceneId}`,
    trackId: 'track-camera',
    sceneId,
    label: `Camera: ${parseResult.suggestedCamera.toUpperCase()}`,
    startTime: 0,
    duration,
    cameraShot: parseResult.suggestedCamera,
    color: '#8b5cf6',
  });

  const scene: SceneData = {
    id: sceneId,
    order,
    name: sceneName,
    description: parseResult.sceneDescription,
    mode,
    duration,
    backgroundAssetId: bgAssetId,
    backgroundColor: '#131722',
    objects,
    dialogues,
    camera: {
      shotType: parseResult.suggestedCamera,
      x: 0,
      y: 0,
      z: 5.5,
      zoom: parseResult.suggestedCamera === 'close-up' ? 1.35 : parseResult.suggestedCamera === 'wide' ? 0.92 : 1.05,
      targetX: 0,
      targetY: 1,
      targetZ: 0,
      fov: 45,
    },
    lighting: makeLighting(parseResult.suggestedLighting),
  };

  return { scene, generatedClips };
}

export function createEmptyTracks(): TimelineTrack[] {
  return [
    { id: 'track-background', type: 'background', name: '1. Background', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-character', type: 'character', name: '2. Character', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-expression', type: 'expression', name: '3. Expressions', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-action', type: 'action', name: '4. Actions', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-2d', type: 'animation-2d', name: '5. 2D Animation', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-3d', type: 'animation-3d', name: '6. 3D Animation', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-props', type: 'props', name: '7. Props', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-camera', type: 'camera', name: '8. Camera', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-effects', type: 'effects', name: '9. Effects', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-voice', type: 'voice', name: '10. Voice / Dialogue', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-music', type: 'music', name: '11. Music', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-sfx', type: 'sfx', name: '12. Sound Effects', muted: false, locked: false, visible: true, clips: [] },
    { id: 'track-subtitles', type: 'subtitles', name: '13. Subtitles', muted: false, locked: false, visible: true, clips: [] },
  ];
}

export function rebuildProjectTimelineFromScenes(
  scenes: SceneData[],
  existingTracks: TimelineTrack[],
): TimelineTrack[] {
  const base = createEmptyTracks();
  // Preserve manual audio/music/voice clips that may not belong directly to auto-generated scene blocks
  const preservedVoiceMusic = existingTracks.reduce<Record<string, TimelineClip[]>>((acc, t) => {
    if (t.type === 'voice' || t.type === 'music' || t.type === 'effects') {
      acc[t.id] = [...t.clips];
    }
    return acc;
  }, {});

  let offset = 0;
  for (const scene of scenes) {
    const dur = Math.max(0.5, scene.duration);
    if (scene.backgroundAssetId) {
      base.find((t) => t.id === 'track-background')?.clips.push({
        id: `auto-bg-${scene.id}`,
        trackId: 'track-background',
        sceneId: scene.id,
        label: scene.name,
        startTime: offset,
        duration: dur,
        assetId: scene.backgroundAssetId,
        color: '#334155',
      });
    }

    for (const obj of scene.objects) {
      if (obj.kind === 'character') {
        base.find((t) => t.id === 'track-character')?.clips.push({
          id: `auto-char-${obj.id}`,
          trackId: 'track-character',
          sceneId: scene.id,
          label: obj.name,
          startTime: offset,
          duration: dur,
          targetObjectId: obj.id,
          color: '#f59e0b',
        });
        base.find((t) => t.id === 'track-expression')?.clips.push({
          id: `auto-expr-${obj.id}`,
          trackId: 'track-expression',
          sceneId: scene.id,
          label: `${obj.name}: ${obj.expressionId}`,
          startTime: offset,
          duration: dur,
          targetObjectId: obj.id,
          expressionId: obj.expressionId,
          color: '#ec4899',
        });
        const actTrackId = obj.dimension === '3d' ? 'track-3d' : 'track-2d';
        base.find((t) => t.id === actTrackId)?.clips.push({
          id: `auto-anim-${obj.id}`,
          trackId: actTrackId,
          sceneId: scene.id,
          label: obj.actionIds.join(' → ') || 'idle',
          startTime: offset,
          duration: dur,
          targetObjectId: obj.id,
          color: obj.dimension === '3d' ? '#0ea5e9' : '#10b981',
          keyframes: obj.keyframes,
        });
      } else if (obj.kind === 'prop') {
        base.find((t) => t.id === 'track-props')?.clips.push({
          id: `auto-prop-${obj.id}`,
          trackId: 'track-props',
          sceneId: scene.id,
          label: obj.name,
          startTime: offset,
          duration: dur,
          targetObjectId: obj.id,
          assetId: obj.assetId,
          color: '#0284c7',
        });
      }
    }

    base.find((t) => t.id === 'track-camera')?.clips.push({
      id: `auto-cam-${scene.id}`,
      trackId: 'track-camera',
      sceneId: scene.id,
      label: `${scene.camera.shotType.toUpperCase()} (${scene.camera.zoom.toFixed(2)}x)`,
      startTime: offset,
      duration: dur,
      cameraShot: scene.camera.shotType,
      color: '#8b5cf6',
    });

    for (const dlg of scene.dialogues) {
      base.find((t) => t.id === 'track-subtitles')?.clips.push({
        id: `auto-sub-${dlg.id}`,
        trackId: 'track-subtitles',
        sceneId: scene.id,
        label: `${dlg.characterName}: ${dlg.text}`,
        startTime: offset + dlg.startTime,
        duration: Math.min(dlg.duration, dur - dlg.startTime),
        subtitleText: `${dlg.characterName}: ${dlg.text}`,
        color: '#6366f1',
      });
      if (dlg.audioAssetId) {
        base.find((t) => t.id === 'track-voice')?.clips.push({
          id: `auto-voice-${dlg.id}`,
          trackId: 'track-voice',
          sceneId: scene.id,
          label: `Thoại: ${dlg.characterName}`,
          startTime: offset + dlg.startTime,
          duration: dlg.duration,
          assetId: dlg.audioAssetId,
          volume: dlg.volume,
          color: '#f43f5e',
        });
      }
    }

    offset += dur;
  }

  for (const t of base) {
    if (preservedVoiceMusic[t.id] && t.clips.length === 0) {
      t.clips = preservedVoiceMusic[t.id];
    }
  }

  return base;
}
