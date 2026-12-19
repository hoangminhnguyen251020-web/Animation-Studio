import * as PIXI from 'pixi.js';
import gsap from 'gsap';
import {
  BUILTIN_ACTIONS,
  BUILTIN_EXPRESSIONS,
  BUILTIN_POSES,
  AssetManager,
} from '@/src/services/asset-manager/assetManager';
import type {
  AssetRecord,
  CharacterProfile,
  KeyframePoint,
  SceneData,
  SceneObjectInstance,
} from '@/src/types/studio';

// Image element cache for deterministic synchronous Canvas 2D compositing & export
const htmlImageCache = new Map<string, HTMLImageElement>();

export async function preloadScene2DImages(
  scene: SceneData,
  assets: AssetRecord[],
  characters: CharacterProfile[],
): Promise<void> {
  const ids = new Set<string>();
  if (scene.backgroundAssetId) ids.add(scene.backgroundAssetId);
  for (const obj of scene.objects) {
    if (obj.assetId) ids.add(obj.assetId);
    if (obj.characterId) {
      const char = characters.find((c) => c.id === obj.characterId);
      if (char?.originalImageAssetId) ids.add(char.originalImageAssetId);
      if (char?.avatarAssetId) ids.add(char.avatarAssetId);
      const exprAsset = char?.expressionAssetMap[obj.expressionId];
      if (exprAsset) ids.add(exprAsset);
      const poseAsset = char?.poseAssetMap[obj.poseId];
      if (poseAsset) ids.add(poseAsset);
    }
  }

  await Promise.all(
    Array.from(ids).map(async (id) => {
      if (htmlImageCache.has(id)) return;
      const asset = assets.find((a) => a.id === id);
      const url = AssetManager.getAssetUrl(asset);
      if (!url) return;
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          htmlImageCache.set(id, img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = url;
      });
    }),
  );
}

export function clear2DImageCache(): void {
  htmlImageCache.clear();
}

function interpolateKeyframes(
  keyframes: KeyframePoint[],
  property: KeyframePoint['property'],
  localTime: number,
  fallback: number,
): number {
  const points = keyframes
    .filter((k) => k.property === property)
    .sort((a, b) => a.time - b.time);
  if (points.length === 0) return fallback;
  if (localTime <= points[0].time) return points[0].value;
  if (localTime >= points[points.length - 1].time) return points[points.length - 1].value;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (localTime >= a.time && localTime <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const rawT = (localTime - a.time) / span;
      const easeFn = gsap.parseEase(b.easing || 'linear');
      const easedT = typeof easeFn === 'function' ? easeFn(rawT) : rawT;
      return a.value + (b.value - a.value) * easedT;
    }
  }
  return fallback;
}

function evaluateActionAtTime(
  actionIds: string[],
  localTime: number,
  speed: number,
  loop: boolean,
): { offsetX: number; offsetY: number; rotation: number; scaleX: number; scaleY: number; boneOverrides: Record<string, number> } {
  const res = {
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    boneOverrides: {} as Record<string, number>,
  };
  if (actionIds.length === 0) return res;

  let cursor = 0;
  let activeAction = BUILTIN_ACTIONS.find((a) => a.id === actionIds[0]);
  let actionLocalNorm = 0;

  for (const id of actionIds) {
    const def = BUILTIN_ACTIONS.find((a) => a.id === id);
    if (!def) continue;
    const dur = Math.max(0.2, def.duration / Math.max(0.2, speed));
    if (localTime >= cursor && localTime <= cursor + dur) {
      activeAction = def;
      actionLocalNorm = (localTime - cursor) / dur;
      break;
    }
    cursor += dur;
    activeAction = def;
    actionLocalNorm = loop ? ((localTime - cursor) % dur) / dur : 1;
  }

  if (!activeAction || activeAction.keyframes.length === 0) return res;
  const tNorm = Math.max(0, Math.min(1, actionLocalNorm < 0 ? 0 : actionLocalNorm));
  const kfs = activeAction.keyframes;

  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (tNorm >= a.time && tNorm <= b.time) {
      const u = (tNorm - a.time) / Math.max(0.0001, b.time - a.time);
      res.offsetX = (a.offsetX ?? 0) + ((b.offsetX ?? 0) - (a.offsetX ?? 0)) * u;
      res.offsetY = (a.offsetY ?? 0) + ((b.offsetY ?? 0) - (a.offsetY ?? 0)) * u;
      res.rotation = (a.rotation ?? 0) + ((b.rotation ?? 0) - (a.rotation ?? 0)) * u;
      res.scaleX = (a.scaleX ?? 1) + ((b.scaleX ?? 1) - (a.scaleX ?? 1)) * u;
      res.scaleY = (a.scaleY ?? 1) + ((b.scaleY ?? 1) - (a.scaleY ?? 1)) * u;

      const boneKeys = new Set([
        ...Object.keys(a.boneOverrides || {}),
        ...Object.keys(b.boneOverrides || {}),
      ]);
      boneKeys.forEach((bk) => {
        const av = a.boneOverrides?.[bk] ?? 0;
        const bv = b.boneOverrides?.[bk] ?? 0;
        res.boneOverrides[bk] = av + (bv - av) * u;
      });
      break;
    }
  }
  return res;
}

function drawModularCharacter(
  ctx: CanvasRenderingContext2D,
  char: CharacterProfile,
  obj: SceneObjectInstance,
  boneOverrides: Record<string, number>,
): void {
  const parts = char.modular2DParts || [];
  const pose = BUILTIN_POSES.find((p) => p.id === obj.poseId) || BUILTIN_POSES[0];
  const expr = BUILTIN_EXPRESSIONS.find((e) => e.id === obj.expressionId) || BUILTIN_EXPRESSIONS[0];
  const face = expr.faceConfig || { eyebrowAngle: 0, eyeOpen: 1, mouthCurve: 0, mouthOpen: 0 };

  const getPart = (slot: string) => parts.find((p) => p.slot === slot);
  const rigBone = (slot: string) => char.rig2DBones?.find((b) => b.boundPartSlot === slot);

  ctx.save();
  ctx.translate(0, pose.yOffset);
  ctx.rotate(((pose.bodyTilt + (boneOverrides.torso || 0)) * Math.PI) / 180);

  // Legs
  for (const legSlot of ['leftLeg', 'rightLeg'] as const) {
    const leg = getPart(legSlot);
    if (!leg) continue;
    const boneRot = (rigBone(legSlot)?.rotation ?? leg.rotation) + (pose.boneRotations[legSlot] ?? 0);
    ctx.save();
    ctx.translate(leg.x, leg.y);
    ctx.rotate((boneRot * Math.PI) / 180);
    ctx.fillStyle = leg.color;
    ctx.beginPath();
    ctx.roundRect(-11 * leg.scaleX, 0, 22 * leg.scaleX, 74 * leg.scaleY, 10);
    ctx.fill();
    // Shoe
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-14 * leg.scaleX, 66 * leg.scaleY, 30 * leg.scaleX, 16, 6);
    ctx.fill();
    ctx.restore();
  }

  // Body
  const body = getPart('body');
  if (body) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.fillStyle = body.color;
    ctx.beginPath();
    ctx.roundRect(-34 * body.scaleX, -48 * body.scaleY, 68 * body.scaleX, 92 * body.scaleY, 16);
    ctx.fill();
    ctx.restore();
  }

  // Clothing collar
  const cloth = getPart('clothing');
  if (cloth) {
    ctx.save();
    ctx.translate(cloth.x, cloth.y);
    ctx.fillStyle = cloth.color;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI);
    ctx.fill();
    ctx.restore();
  }

  // Arms
  for (const armSlot of ['leftArm', 'rightArm'] as const) {
    const arm = getPart(armSlot);
    if (!arm) continue;
    const baseRot = rigBone(armSlot)?.rotation ?? arm.rotation;
    const poseRot = pose.boneRotations[armSlot] ?? 0;
    const actRot = boneOverrides[armSlot] ?? 0;
    ctx.save();
    ctx.translate(arm.x, arm.y);
    ctx.rotate(((baseRot + poseRot + actRot) * Math.PI) / 180);
    ctx.fillStyle = arm.color;
    ctx.beginPath();
    ctx.roundRect(-9 * arm.scaleX, 0, 18 * arm.scaleX, 64 * arm.scaleY, 9);
    ctx.fill();
    ctx.restore();
  }

  // Head
  const head = getPart('head');
  if (head) {
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.scale(char.bodyProportions.headRatio, char.bodyProportions.headRatio);
    ctx.fillStyle = head.color;
    ctx.beginPath();
    ctx.arc(0, 0, 40 * head.scaleX, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    const hair = getPart('hair');
    if (hair) {
      ctx.fillStyle = hair.color;
      ctx.beginPath();
      ctx.arc(0, -10, 42 * hair.scaleX, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // Shy blush
    if (obj.expressionId === 'shy' || obj.expressionId === 'very_happy') {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-20, 10, 8, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(20, 10, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyebrows
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const browRad = (face.eyebrowAngle * obj.expressionIntensity * Math.PI) / 180;
    ctx.save();
    ctx.translate(-14, -14);
    ctx.rotate(-browRad);
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(14, -14);
    ctx.rotate(browRad);
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();
    ctx.restore();

    // Eyes
    const eyes = getPart('eyes');
    ctx.fillStyle = eyes?.color || '#0f172a';
    const eyeH = Math.max(1.5, 6 * face.eyeOpen);
    ctx.beginPath();
    ctx.ellipse(-14, -3, 5, eyeH, 0, 0, Math.PI * 2);
    ctx.ellipse(14, -3, 5, eyeH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tears if crying
    if (obj.expressionId === 'crying') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(-15, 8, 2.5, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(15, 8, 2.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nose
    const nose = getPart('nose');
    ctx.fillStyle = nose?.color || '#d99a74';
    ctx.beginPath();
    ctx.arc(0, 6, 3, 0, Math.PI * 2);
    ctx.fill();

    // Mouth
    ctx.strokeStyle = '#991b1b';
    ctx.fillStyle = '#7f1d1d';
    ctx.lineWidth = 3;
    const curve = face.mouthCurve * 10 * obj.expressionIntensity;
    const open = face.mouthOpen * 10 * obj.expressionIntensity;
    ctx.beginPath();
    ctx.moveTo(-11, 18);
    ctx.quadraticCurveTo(0, 18 + curve, 11, 18);
    if (open > 2) {
      ctx.quadraticCurveTo(0, 18 + curve + open, -11, 18);
      ctx.fill();
    } else {
      ctx.stroke();
    }

    ctx.restore();
  }

  ctx.restore();
}

export function render2DSceneToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: SceneData,
  localTime: number,
  assets: AssetRecord[],
  characters: CharacterProfile[],
  options: {
    showGrid?: boolean;
    selectedObjectId?: string | null;
    transparentBackground?: boolean;
    renderSubtitles?: boolean;
  } = {},
): void {
  const scaleToStage = Math.min(width / 1920, height / 1080);
  const offsetX = (width - 1920 * scaleToStage) / 2;
  const offsetY = (height - 1080 * scaleToStage) / 2;

  ctx.clearRect(0, 0, width, height);

  if (!options.transparentBackground) {
    ctx.fillStyle = scene.backgroundColor || '#0f172a';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scaleToStage, scaleToStage);

  // Camera zoom / pan in 1920x1080 virtual coordinates
  const camZoom = scene.camera.zoom || 1;
  ctx.save();
  ctx.translate(960, 540);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-960 - scene.camera.x * 120, -540 + scene.camera.y * 80);

  // Background image
  if (!options.transparentBackground && scene.backgroundAssetId) {
    const bgImg = htmlImageCache.get(scene.backgroundAssetId);
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, 1920, 1080);
    }
  }

  // Lighting mood tint overlay
  if (!options.transparentBackground && scene.lighting.mood !== 'daylight') {
    ctx.save();
    if (scene.lighting.mood === 'night') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    } else if (scene.lighting.mood === 'sunset') {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
    } else if (scene.lighting.mood === 'dramatic') {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.32)';
    } else {
      ctx.fillStyle = 'transparent';
    }
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.restore();
  }

  // Grid snap helper
  if (options.showGrid) {
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= 1920; gx += 120) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, 1080);
      ctx.stroke();
    }
    for (let gy = 0; gy <= 1080; gy += 120) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(1920, gy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Sort objects by layerOrder
  const sortedObjects = [...scene.objects]
    .filter((o) => o.visible && o.dimension === '2d')
    .sort((a, b) => a.layerOrder - b.layerOrder);

  for (const obj of sortedObjects) {
    const actDelta =
      obj.kind === 'character'
        ? evaluateActionAtTime(obj.actionIds, localTime, obj.animationSpeed, obj.loopAnimation)
        : { offsetX: 0, offsetY: 0, rotation: 0, scaleX: 1, scaleY: 1, boneOverrides: {} };

    const posX = interpolateKeyframes(obj.keyframes, 'x', localTime, obj.x) + actDelta.offsetX;
    const posY = interpolateKeyframes(obj.keyframes, 'y', localTime, obj.y) + actDelta.offsetY;
    const rot = interpolateKeyframes(obj.keyframes, 'rotation', localTime, obj.rotation) + actDelta.rotation;
    const scX = interpolateKeyframes(obj.keyframes, 'scaleX', localTime, obj.scaleX) * actDelta.scaleX;
    const scY = interpolateKeyframes(obj.keyframes, 'scaleY', localTime, obj.scaleY) * actDelta.scaleY;
    const alpha = interpolateKeyframes(obj.keyframes, 'opacity', localTime, obj.opacity);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(posX, posY);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.scale(scX, scY);

    const char = obj.characterId ? characters.find((c) => c.id === obj.characterId) : undefined;
    // Check expression or pose override image on character
    const exprOverrideAssetId = char?.expressionAssetMap[obj.expressionId];
    const poseOverrideAssetId = char?.poseAssetMap[obj.poseId];
    const imgAssetId = exprOverrideAssetId || poseOverrideAssetId || obj.assetId;
    const img = imgAssetId ? htmlImageCache.get(imgAssetId) : undefined;

    if (img) {
      const assetMeta = assets.find((a) => a.id === imgAssetId);
      if (assetMeta?.metadata?.isSpriteSheet && assetMeta.metadata.cols && assetMeta.metadata.rows) {
        const cols = assetMeta.metadata.cols;
        const rows = assetMeta.metadata.rows;
        const total = assetMeta.metadata.frameCount || cols * rows;
        const frameIdx = Math.floor((localTime * 8 * obj.animationSpeed) % total);
        const fw = img.width / cols;
        const fh = img.height / rows;
        const fx = (frameIdx % cols) * fw;
        const fy = Math.floor(frameIdx / cols) * fh;
        ctx.drawImage(img, fx, fy, fw, fh, -160, -220, 320, 440);
      } else {
        const targetH = obj.kind === 'prop' ? 240 : 380;
        const ratio = img.width / Math.max(1, img.height);
        const targetW = targetH * ratio;
        ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
      }
    } else if (char && char.modular2DParts && char.modular2DParts.length > 0) {
      drawModularCharacter(ctx, char, obj, actDelta.boneOverrides);
    } else {
      ctx.fillStyle = obj.tintColor || '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-70, -110, 140, 220, 16);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 20px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(obj.name, 0, 6);
    }

    if (options.selectedObjectId === obj.id) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3 / Math.max(0.4, Math.abs(scX));
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(-140, -180, 280, 360);
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  ctx.restore(); // camera transform

  // Dialogue speech bubble / subtitle bar
  if (options.renderSubtitles !== false) {
    const activeDlgs = scene.dialogues.filter(
      (d) => localTime >= d.startTime && localTime <= d.startTime + d.duration,
    );
    if (activeDlgs.length > 0) {
      const dlg = activeDlgs[0];
      ctx.save();
      ctx.fillStyle = 'rgba(11, 13, 18, 0.84)';
      ctx.beginPath();
      ctx.roundRect(260, 910, 1400, 110, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(dlg.characterName, 960, 948);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '500 30px "DM Sans", sans-serif';
      ctx.fillText(dlg.text, 960, 992, 1320);
      ctx.restore();
    }
  }

  ctx.restore();
}

// PixiJS v8 Interactive 2D Stage Wrapper
export class PixiStage2DEngine {
  private app: PIXI.Application | null = null;
  private rootContainer: PIXI.Container | null = null;
  private canvasFallback: HTMLCanvasElement | null = null;
  private host: HTMLElement | null = null;
  private destroyed = false;

  async mount(host: HTMLElement): Promise<void> {
    this.host = host;
    this.destroyed = false;
    host.innerHTML = '';

    // Create dedicated 2D Canvas backed by PixiJS Texture or direct PixiJS Application
    const canvas = document.createElement('canvas');
    canvas.className = 'w-full h-full block';
    canvas.width = Math.max(640, host.clientWidth || 960);
    canvas.height = Math.max(360, host.clientHeight || 540);
    host.appendChild(canvas);
    this.canvasFallback = canvas;

    try {
      const app = new PIXI.Application();
      await app.init({
        width: canvas.width,
        height: canvas.height,
        backgroundAlpha: 0,
        antialias: true,
        preference: 'webgl',
      });
      if (this.destroyed) {
        app.destroy(true);
        return;
      }
      this.app = app;
      this.rootContainer = new PIXI.Container();
      app.stage.addChild(this.rootContainer);
    } catch {
      // Canvas 2D fallback remains active seamlessly
      this.app = null;
    }
  }

  render(
    scene: SceneData,
    localTime: number,
    assets: AssetRecord[],
    characters: CharacterProfile[],
    options: {
      showGrid?: boolean;
      selectedObjectId?: string | null;
      transparentBackground?: boolean;
    } = {},
  ): HTMLCanvasElement | null {
    if (!this.canvasFallback) return null;
    if (this.host) {
      const w = Math.max(320, this.host.clientWidth);
      const h = Math.max(180, this.host.clientHeight);
      if (this.canvasFallback.width !== w || this.canvasFallback.height !== h) {
        this.canvasFallback.width = w;
        this.canvasFallback.height = h;
      }
    }
    const ctx = this.canvasFallback.getContext('2d');
    if (ctx) {
      render2DSceneToCanvas(
        ctx,
        this.canvasFallback.width,
        this.canvasFallback.height,
        scene,
        localTime,
        assets,
        characters,
        options,
      );
    }
    return this.canvasFallback;
  }

  dispose(): void {
    this.destroyed = true;
    if (this.app) {
      this.app.destroy(true);
      this.app = null;
    }
    if (this.canvasFallback && this.canvasFallback.parentNode) {
      this.canvasFallback.parentNode.removeChild(this.canvasFallback);
    }
    this.canvasFallback = null;
    this.rootContainer = null;
    this.host = null;
  }
}
