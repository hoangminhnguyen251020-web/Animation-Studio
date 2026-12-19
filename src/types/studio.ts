export const PROJECT_SCHEMA_VERSION = 1;

export type StudioMode = 'easy' | 'pro';
export type MovieType = '2d' | '3d' | 'hybrid';
export type AspectRatioPreset = '16:9' | '9:16' | '1:1' | 'custom';
export type SidebarModuleId =
  | 'dashboard'
  | 'projects'
  | 'movie-creator'
  | 'script-studio'
  | 'character-studio'
  | 'expression-library'
  | 'pose-action-library'
  | 'background-studio'
  | 'asset-library'
  | 'scene-creator'
  | 'animation-2d'
  | 'animation-3d'
  | 'hybrid-studio'
  | 'timeline-editor'
  | 'audio-studio'
  | 'video-export'
  | 'settings';

export type SaveStatus = 'saved' | 'saving' | 'error' | 'idle';

export type AssetKind =
  | 'character-2d'
  | 'character-3d'
  | 'background'
  | 'prop'
  | 'audio'
  | 'effect'
  | 'subtitle';

export interface AssetRecord {
  id: string; // Stable UUID — never a volatile Object URL
  name: string;
  kind: AssetKind;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  duration?: number; // seconds for audio
  createdAt: number;
  tags: string[];
  category?: string;
  // Binary blob stored directly in IndexedDB; optional SVG string for procedural starters
  blob?: Blob;
  dataUrl?: string; // Used only for small procedural/SVG assets
  isBuiltIn?: boolean;
  metadata?: {
    hasTransparency?: boolean;
    isSpriteSheet?: boolean;
    frameCount?: number;
    cols?: number;
    rows?: number;
    modelFormat?: 'glb' | 'gltf' | 'vrm' | 'obj' | 'primitive-3d';
    hasSkeleton?: boolean;
    boneNames?: string[];
    animationClipNames?: string[];
    morphTargetNames?: string[];
    sfxPresetId?: string;
  };
}

export interface Modular2DPart {
  id: string;
  slot: 'head' | 'eyes' | 'nose' | 'mouth' | 'hair' | 'body' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg' | 'clothing';
  shape: string;
  color: string;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
}

export interface Bone2DNode {
  id: string;
  name: string;
  parentId: string | null;
  x: number;
  y: number;
  length: number;
  rotation: number; // degrees
  weight: number; // 0..1
  boundPartSlot?: Modular2DPart['slot'] | string;
}

export interface Primitive3DPart {
  id: string;
  slot: 'head' | 'body' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg' | 'eyes' | 'nose' | 'mouth' | 'accessory';
  geometry: 'sphere' | 'box' | 'cylinder' | 'capsule' | 'cone';
  color: string;
  roughness: number;
  metalness: number;
  position: [number, number, number];
  scale: [number, number, number];
  rotation: [number, number, number];
}

export type ExpressionId =
  | 'neutral'
  | 'happy'
  | 'very_happy'
  | 'sad'
  | 'crying'
  | 'angry'
  | 'surprised'
  | 'scared'
  | 'laughing'
  | 'thinking'
  | 'confused'
  | 'shy'
  | 'determined'
  | 'tired'
  | 'disappointed';

export interface ExpressionDef {
  id: ExpressionId | string;
  name: string;
  viName: string;
  description: string;
  intensity: number; // 0..1
  duration: number; // seconds
  compatibleCharacterIds: string[] | 'all';
  isCustom?: boolean;
  previewAssetId?: string;
  faceConfig?: {
    eyebrowAngle: number;
    eyeOpen: number;
    mouthCurve: number;
    mouthOpen: number;
  };
}

export type PoseId =
  | 'standing'
  | 'sitting'
  | 'kneeling'
  | 'squatting'
  | 'bending'
  | 'lying'
  | 'arms_crossed'
  | 'hands_raised'
  | 'holding_object'
  | 'pointing';

export interface PoseDef {
  id: PoseId | string;
  name: string;
  viName: string;
  description: string;
  boneRotations: Record<string, number>;
  bodyTilt: number;
  yOffset: number;
}

export type ActionId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'sit'
  | 'stand'
  | 'wave'
  | 'talk'
  | 'turn_head'
  | 'blink'
  | 'smile'
  | 'cry'
  | 'look_left'
  | 'look_right'
  | 'fall'
  | 'rise'
  | 'open_door'
  | 'pick_up_object'
  | 'put_down_object'
  | 'hold_object';

export interface ActionKeyframe {
  time: number; // normalized 0..1
  offsetX?: number;
  offsetY?: number;
  offsetZ?: number;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  boneOverrides?: Record<string, number>;
}

export interface ActionDef {
  id: ActionId | string;
  name: string;
  viName: string;
  description: string;
  duration: number;
  speed: number;
  direction: 'left' | 'right' | 'center' | 'forward';
  startPose: PoseId | string;
  endPose: PoseId | string;
  loop: boolean;
  keyframes: ActionKeyframe[];
  compatibleCharacterIds: string[] | 'all';
  isCustom?: boolean;
}

export interface CharacterProfile {
  id: string; // Fixed Character ID
  name: string;
  type: '2d' | '3d' | 'hybrid';
  avatarAssetId?: string;
  originalImageAssetId?: string;
  referenceAssetIds: string[];
  model3DAssetId?: string;
  description: string;
  clothing: string;
  bodyProportions: {
    heightScale: number;
    widthScale: number;
    headRatio: number;
  };
  locked: boolean; // Character Lock between scenes
  modular2DParts?: Modular2DPart[];
  rig2DBones?: Bone2DNode[];
  primitive3DParts?: Primitive3DPart[];
  expressionAssetMap: Record<string, string>; // expressionId -> assetId
  poseAssetMap: Record<string, string>; // poseId -> assetId
  defaultExpressionId: string;
  defaultPoseId: string;
  aliases: string[]; // For prompt matching (e.g., ["cậu bé", "An", "bé trai"])
  createdAt: number;
  updatedAt: number;
}

export type CameraShotType =
  | 'wide'
  | 'medium'
  | 'close-up'
  | 'tracking'
  | 'pan'
  | 'zoom'
  | 'follow';

export interface SceneCameraConfig {
  shotType: CameraShotType;
  x: number;
  y: number;
  z: number;
  zoom: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
}

export interface SceneLightingConfig {
  ambientIntensity: number;
  ambientColor: string;
  keyIntensity: number;
  keyColor: string;
  rimIntensity: number;
  rimColor: string;
  mood: 'daylight' | 'sunset' | 'night' | 'studio' | 'dramatic';
}

export interface KeyframePoint {
  id: string;
  time: number; // seconds relative to scene start
  property: 'x' | 'y' | 'z' | 'rotation' | 'scaleX' | 'scaleY' | 'opacity' | 'cameraZoom';
  value: number;
  easing: 'linear' | 'power1.inOut' | 'power2.out' | 'back.out' | 'bounce.out';
}

export interface SceneObjectInstance {
  id: string;
  name: string;
  kind: 'character' | 'prop' | 'effect' | 'text';
  dimension: '2d' | '3d';
  characterId?: string;
  assetId?: string;
  x: number; // 2D canvas normalized or pixel coords (1920x1080 space)
  y: number;
  z: number; // 3D depth / layer order
  rotation: number; // degrees in 2D or Y-rad in 3D
  rotationX: number;
  rotationZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  opacity: number;
  layerOrder: number;
  locked: boolean;
  visible: boolean;
  expressionId: string;
  expressionIntensity: number;
  poseId: string;
  actionIds: string[];
  active3DClipName?: string;
  animationSpeed: number;
  loopAnimation: boolean;
  materialRoughness?: number;
  materialMetalness?: number;
  tintColor?: string;
  keyframes: KeyframePoint[];
}

export interface DialogueEntry {
  id: string;
  characterId?: string;
  characterName: string;
  text: string;
  startTime: number;
  duration: number;
  audioAssetId?: string;
  volume: number;
  showBubble: boolean;
}

export interface SceneData {
  id: string;
  order: number;
  name: string;
  description: string;
  mode: MovieType;
  duration: number; // seconds
  backgroundAssetId?: string;
  backgroundColor: string;
  objects: SceneObjectInstance[];
  dialogues: DialogueEntry[];
  camera: SceneCameraConfig;
  lighting: SceneLightingConfig;
  notes?: string;
}

export type TimelineTrackType =
  | 'background'
  | 'character'
  | 'expression'
  | 'action'
  | 'animation-2d'
  | 'animation-3d'
  | 'props'
  | 'camera'
  | 'effects'
  | 'voice'
  | 'music'
  | 'sfx'
  | 'subtitles';

export interface TimelineClip {
  id: string;
  trackId: string;
  sceneId: string;
  label: string;
  startTime: number; // global project seconds
  duration: number;
  targetObjectId?: string;
  assetId?: string;
  sfxPresetId?: string;
  expressionId?: string;
  poseId?: string;
  actionId?: string;
  cameraShot?: CameraShotType;
  subtitleText?: string;
  volume?: number; // 0..1
  fadeIn?: number; // seconds
  fadeOut?: number; // seconds
  trimStart?: number;
  color: string;
  keyframes?: KeyframePoint[];
}

export interface TimelineTrack {
  id: string;
  type: TimelineTrackType;
  name: string;
  muted: boolean;
  locked: boolean;
  visible: boolean;
  clips: TimelineClip[];
}

export interface ProjectData {
  schemaVersion: number;
  id: string;
  name: string;
  movieType: MovieType;
  genre: string;
  aspectRatio: AspectRatioPreset;
  width: number;
  height: number;
  fps: 24 | 30 | 60;
  scriptRaw: string;
  scenes: SceneData[];
  tracks: TimelineTrack[];
  characterIds: string[];
  createdAt: number;
  updatedAt: number;
  lowPerformanceMode: boolean;
}

export interface ParsedActionStep {
  id: string;
  actionId: string;
  label: string;
  startTime: number;
  duration: number;
  speed: number;
  startPose: string;
  endPose: string;
  transition: string;
  matched: boolean;
}

export interface PromptParseResult {
  sceneDescription: string;
  detectedCharacters: Array<{
    extractedName: string;
    matchedCharacterId?: string;
    confidence: 'exact' | 'alias' | 'ambiguous' | 'missing';
    candidates: string[];
  }>;
  detectedExpressions: Array<{
    expressionId: string;
    reason: string;
    negated: boolean;
  }>;
  detectedPoses: Array<{
    poseId: string;
    reason: string;
  }>;
  actionSequence: ParsedActionStep[];
  detectedBackground: {
    keyword: string;
    category: string;
    matchedAssetId?: string;
  } | null;
  detectedProps: Array<{
    keyword: string;
    matchedAssetId?: string;
  }>;
  dialogues: Array<{
    speaker: string;
    text: string;
  }>;
  suggestedSfx: Array<{
    sfxPresetId: string;
    label: string;
    reason: string;
  }>;
  suggestedCamera: CameraShotType;
  suggestedLighting: SceneLightingConfig['mood'];
  estimatedDuration: number;
  missingWarnings: string[];
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  code:
    | 'MISSING_CHARACTER'
    | 'MISSING_BACKGROUND'
    | 'MISSING_PROPS'
    | 'MISSING_AUDIO'
    | 'INVALID_MODEL'
    | 'MISSING_SKELETON'
    | 'UNSUPPORTED_ANIMATION'
    | 'ZERO_DURATION'
    | 'TIMELINE_CONFLICT'
    | 'OBJECT_OUTSIDE_FRAME'
    | 'UNSUPPORTED_CODEC'
    | 'INSUFFICIENT_MEMORY';
  sceneId?: string;
  sceneName?: string;
  message: string;
  fixHint: string;
  targetModule: SidebarModuleId;
}

export interface ExportConfig {
  aspectRatio: AspectRatioPreset;
  resolution: '720p' | '1080p' | '4k';
  width: number;
  height: number;
  fps: 24 | 30 | 60;
  format: 'mp4' | 'webm' | 'png-frame';
  includeAudio: boolean;
  includeSubtitles: boolean;
}
