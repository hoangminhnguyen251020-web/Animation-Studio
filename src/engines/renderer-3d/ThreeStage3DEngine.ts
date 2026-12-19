import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { AssetManager } from '@/src/services/asset-manager/assetManager';
import type {
  AssetRecord,
  CharacterProfile,
  Primitive3DPart,
  SceneData,
  SceneObjectInstance,
} from '@/src/types/studio';

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export interface Loaded3DInspection {
  hasSkeleton: boolean;
  boneNames: string[];
  animationClipNames: string[];
  morphTargetNames: string[];
  meshCount: number;
}

function buildPrimitiveGeometry(part: Primitive3DPart): THREE.BufferGeometry {
  switch (part.geometry) {
    case 'sphere':
      return new THREE.SphereGeometry(1, 24, 20);
    case 'cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
    case 'capsule':
      return new THREE.CapsuleGeometry(0.5, 1, 8, 16);
    case 'cone':
      return new THREE.ConeGeometry(0.5, 1, 20);
    case 'box':
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

export function buildComposite3DCharacterGroup(
  parts: Primitive3DPart[],
  castShadow = true,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'PrimitiveCharacterRoot';

  parts.forEach((part) => {
    const geo = buildPrimitiveGeometry(part);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(part.color),
      roughness: part.roughness,
      metalness: part.metalness,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = part.slot;
    mesh.position.set(part.position[0], part.position[1], part.position[2]);
    mesh.scale.set(part.scale[0], part.scale[1], part.scale[2]);
    mesh.rotation.set(part.rotation[0], part.rotation[1], part.rotation[2]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    root.add(mesh);
  });

  return root;
}

export async function exportGroupToGLB(group: THREE.Object3D): Promise<Blob> {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      group,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(new Blob([result], { type: 'model/gltf-binary' }));
        } else {
          const json = JSON.stringify(result);
          resolve(new Blob([json], { type: 'model/gltf+json' }));
        }
      },
      (err) => reject(err),
      { binary: true },
    );
  });
}

export async function inspect3DAssetFile(asset: AssetRecord): Promise<Loaded3DInspection> {
  const url = AssetManager.getAssetUrl(asset);
  if (!url) {
    return {
      hasSkeleton: false,
      boneNames: [],
      animationClipNames: [],
      morphTargetNames: [],
      meshCount: 0,
    };
  }

  const ext = asset.metadata?.modelFormat || 'glb';
  if (ext === 'obj') {
    const loader = new OBJLoader();
    const obj = await loader.loadAsync(url);
    let meshCount = 0;
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) meshCount++;
    });
    return {
      hasSkeleton: false,
      boneNames: [],
      animationClipNames: [],
      morphTargetNames: [],
      meshCount,
    };
  }

  const loader = new GLTFLoader();
  const gltf: GLTF = await loader.loadAsync(url);
  const boneNames: string[] = [];
  const morphSet = new Set<string>();
  let hasSkeleton = false;
  let meshCount = 0;

  gltf.scene.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      meshCount++;
      const m = child as THREE.Mesh;
      if (m.morphTargetDictionary) {
        Object.keys(m.morphTargetDictionary).forEach((k) => morphSet.add(k));
      }
    }
    if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
      hasSkeleton = true;
      const sk = child as THREE.SkinnedMesh;
      sk.skeleton?.bones.forEach((b) => {
        if (!boneNames.includes(b.name)) boneNames.push(b.name);
      });
    }
    if ((child as THREE.Bone).isBone) {
      hasSkeleton = true;
      if (!boneNames.includes(child.name)) boneNames.push(child.name);
    }
  });

  return {
    hasSkeleton,
    boneNames,
    animationClipNames: gltf.animations.map((a) => a.name || 'Clip'),
    morphTargetNames: Array.from(morphSet),
    meshCount,
  };
}

export class ThreeStage3DEngine {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls | null = null;
  private host: HTMLElement | null = null;
  private envMap: THREE.Texture | null = null;

  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private floorMesh: THREE.Mesh;
  private gridHelper: THREE.GridHelper;

  private loadedModels = new Map<
    string,
    {
      root: THREE.Object3D;
      mixer?: THREE.AnimationMixer;
      clips: THREE.AnimationClip[];
      skeletonHelper?: THREE.SkeletonHelper;
      assetKey: string;
    }
  >();

  private gltfLoader = new GLTFLoader();
  private objLoader = new OBJLoader();
  private wireframeMode = false;
  private showSkeleton = false;
  private transparentMode = false;

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0e121b);
    this.scene.fog = new THREE.FogExp2(0x0e121b, 0.035);

    this.camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
    this.camera.position.set(0, 2.2, 6.2);

    this.fillLight = new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.75);
    this.scene.add(this.fillLight);

    this.keyLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
    this.keyLight.position.set(4, 7, 5);
    this.keyLight.castShadow = !isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 25;
    this.keyLight.shadow.camera.left = -6;
    this.keyLight.shadow.camera.right = 6;
    this.keyLight.shadow.camera.top = 6;
    this.keyLight.shadow.camera.bottom = -6;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.7);
    this.rimLight.position.set(-4, 4, -5);
    this.scene.add(this.rimLight);

    const floorGeo = new THREE.PlaneGeometry(40, 40);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x141923,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    this.gridHelper = new THREE.GridHelper(20, 20, 0x334155, 0x1e293b);
    this.gridHelper.position.y = 0.01;
    this.scene.add(this.gridHelper);
  }

  mount(host: HTMLElement, options: { transparent?: boolean; interactive?: boolean } = {}): void {
    this.host = host;
    this.transparentMode = Boolean(options.transparent);

    const width = Math.max(320, host.clientWidth || 960);
    const height = Math.max(180, host.clientHeight || 540);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: this.transparentMode,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.transparentMode) {
      renderer.setClearColor(0x000000, 0);
      this.scene.background = null;
      this.scene.fog = null;
      this.floorMesh.visible = false;
      this.gridHelper.visible = false;
    }

    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();

    host.innerHTML = '';
    renderer.domElement.className = 'w-full h-full block';
    host.appendChild(renderer.domElement);
    this.renderer = renderer;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    if (options.interactive !== false) {
      const controls = new OrbitControls(this.camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.target.set(0, 1, 0);
      controls.update();
      this.controls = controls;
    }
  }

  setOptions(opts: { wireframe?: boolean; showSkeleton?: boolean; showGrid?: boolean }): void {
    if (typeof opts.wireframe === 'boolean') {
      this.wireframeMode = opts.wireframe;
      this.loadedModels.forEach((item) => {
        item.root.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const mat = (c as THREE.Mesh).material;
            if (Array.isArray(mat)) {
              mat.forEach((m) => {
                if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = this.wireframeMode;
              });
            } else if (mat && 'wireframe' in mat) {
              (mat as THREE.MeshStandardMaterial).wireframe = this.wireframeMode;
            }
          }
        });
      });
    }
    if (typeof opts.showSkeleton === 'boolean') {
      this.showSkeleton = opts.showSkeleton;
      this.loadedModels.forEach((item) => {
        if (item.skeletonHelper) {
          item.skeletonHelper.visible = this.showSkeleton;
        }
      });
    }
    if (typeof opts.showGrid === 'boolean' && !this.transparentMode) {
      this.gridHelper.visible = opts.showGrid;
    }
  }

  async syncScene(
    sceneData: SceneData,
    assets: AssetRecord[],
    characters: CharacterProfile[],
    localTime: number,
  ): Promise<void> {
    // Lighting
    this.keyLight.intensity = sceneData.lighting.keyIntensity;
    this.keyLight.color.set(sceneData.lighting.keyColor);
    this.fillLight.intensity = sceneData.lighting.ambientIntensity;
    this.rimLight.intensity = sceneData.lighting.rimIntensity;
    this.rimLight.color.set(sceneData.lighting.rimColor);

    if (!this.transparentMode) {
      const bgCol =
        sceneData.lighting.mood === 'night'
          ? 0x090d16
          : sceneData.lighting.mood === 'sunset'
            ? 0x261714
            : 0x0e121b;
      this.scene.background = new THREE.Color(bgCol);
      this.scene.fog = new THREE.FogExp2(bgCol, 0.03);
    }

    const objects3D = sceneData.objects.filter((o) => o.visible && o.dimension === '3d');
    const activeIds = new Set(objects3D.map((o) => o.id));

    // Remove stale objects
    for (const [id, entry] of this.loadedModels.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.root);
        if (entry.skeletonHelper) this.scene.remove(entry.skeletonHelper);
        this.loadedModels.delete(id);
      }
    }

    // Load or update active 3D objects
    for (const obj of objects3D) {
      await this.ensureObjectLoaded(obj, assets, characters);
      const entry = this.loadedModels.get(obj.id);
      if (!entry) continue;

      // Map 1920x1080 virtual stage X into 3D world X (-4..4)
      const worldX = ((obj.x - 960) / 960) * 4.2;
      const worldY = Math.max(0, (680 - obj.y) / 300);
      entry.root.position.set(worldX, worldY, obj.z);
      entry.root.rotation.set(obj.rotationX, (obj.rotation * Math.PI) / 180, obj.rotationZ);
      entry.root.scale.set(obj.scaleX, obj.scaleY, obj.scaleZ);

      // Update animation clip at exact localTime
      if (entry.mixer && entry.clips.length > 0) {
        const clip =
          entry.clips.find((c) => c.name === obj.active3DClipName) || entry.clips[0];
        const action = entry.mixer.clipAction(clip);
        if (!action.isRunning()) {
          entry.mixer.stopAllAction();
          action.play();
        }
        entry.mixer.setTime(localTime * obj.animationSpeed);
      } else {
        // Procedural idle/walk motion for primitive 3D characters
        if (obj.actionIds.includes('walk') || obj.actionIds.includes('run')) {
          const swing = Math.sin(localTime * 6) * 0.45;
          const lArm = entry.root.getObjectByName('leftArm');
          const rArm = entry.root.getObjectByName('rightArm');
          const lLeg = entry.root.getObjectByName('leftLeg');
          const rLeg = entry.root.getObjectByName('rightLeg');
          if (lArm) lArm.rotation.x = swing;
          if (rArm) rArm.rotation.x = -swing;
          if (lLeg) lLeg.rotation.x = -swing;
          if (rLeg) rLeg.rotation.x = swing;
          entry.root.position.x = worldX + Math.min(2.2, localTime * 0.6);
        } else {
          entry.root.position.y = worldY + Math.sin(localTime * 2.2) * 0.03;
        }
      }

      // Morph target expression intensity if supported
      entry.root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          if (m.morphTargetDictionary && m.morphTargetInfluences) {
            Object.keys(m.morphTargetDictionary).forEach((k) => {
              const idx = m.morphTargetDictionary![k];
              const match = k.toLowerCase().includes(obj.expressionId.toLowerCase());
              m.morphTargetInfluences![idx] = match ? obj.expressionIntensity : 0;
            });
          }
        }
      });
    }
  }

  private async ensureObjectLoaded(
    obj: SceneObjectInstance,
    assets: AssetRecord[],
    characters: CharacterProfile[],
  ): Promise<void> {
    const char = obj.characterId ? characters.find((c) => c.id === obj.characterId) : undefined;
    const assetId = char?.model3DAssetId || obj.assetId;
    const assetKey = `${assetId || 'prim'}-${char?.updatedAt || 0}`;

    const existing = this.loadedModels.get(obj.id);
    if (existing && existing.assetKey === assetKey) return;
    if (existing) {
      this.scene.remove(existing.root);
      if (existing.skeletonHelper) this.scene.remove(existing.skeletonHelper);
      this.loadedModels.delete(obj.id);
    }

    const asset = assetId ? assets.find((a) => a.id === assetId) : undefined;
    const url = AssetManager.getAssetUrl(asset);

    if (url && asset && (asset.kind === 'character-3d' || asset.metadata?.modelFormat)) {
      try {
        const fmt = asset.metadata?.modelFormat || 'glb';
        if (fmt === 'obj') {
          const root = await this.objLoader.loadAsync(url);
          this.normalizeAndAdd(obj.id, assetKey, root, []);
          return;
        } else {
          const gltf = await this.gltfLoader.loadAsync(url);
          this.normalizeAndAdd(obj.id, assetKey, gltf.scene, gltf.animations);
          return;
        }
      } catch {
        // Fallback to primitive character below
      }
    }

    if (char?.primitive3DParts && char.primitive3DParts.length > 0) {
      const group = buildComposite3DCharacterGroup(char.primitive3DParts, !isSoftwareGl);
      this.scene.add(group);
      this.loadedModels.set(obj.id, { root: group, clips: [], assetKey });
      return;
    }

    // Generic 3D prop composite (box + base trim)
    const fallbackGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.8, 0.8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.2 }),
    );
    body.position.y = 0.4;
    body.castShadow = !isSoftwareGl;
    fallbackGroup.add(body);
    this.scene.add(fallbackGroup);
    this.loadedModels.set(obj.id, { root: fallbackGroup, clips: [], assetKey });
  }

  private normalizeAndAdd(
    objId: string,
    assetKey: string,
    root: THREE.Object3D,
    clips: THREE.AnimationClip[],
  ): void {
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(0.01, size.x, size.y, size.z);
    const normScale = 1.9 / maxDim;
    root.scale.multiplyScalar(normScale);

    const newBox = new THREE.Box3().setFromObject(root);
    root.position.y -= newBox.min.y;

    root.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = !isSoftwareGl;
        c.receiveShadow = true;
      }
    });

    this.scene.add(root);
    const mixer = clips.length > 0 ? new THREE.AnimationMixer(root) : undefined;
    let skeletonHelper: THREE.SkeletonHelper | undefined;
    let hasSkinned = false;
    root.traverse((c) => {
      if ((c as THREE.SkinnedMesh).isSkinnedMesh || (c as THREE.Bone).isBone) {
        hasSkinned = true;
      }
    });
    if (hasSkinned) {
      skeletonHelper = new THREE.SkeletonHelper(root);
      skeletonHelper.visible = this.showSkeleton;
      this.scene.add(skeletonHelper);
    }

    this.loadedModels.set(objId, {
      root,
      mixer,
      clips,
      skeletonHelper,
      assetKey,
    });
  }

  renderFrame(width?: number, height?: number): HTMLCanvasElement | null {
    if (!this.renderer) return null;
    if (width && height) {
      const c = this.renderer.domElement;
      if (c.width !== width || c.height !== height) {
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.host) {
      const w = Math.max(320, this.host.clientWidth);
      const h = Math.max(180, this.host.clientHeight);
      const c = this.renderer.domElement;
      if (c.clientWidth !== w || c.clientHeight !== h) {
        this.renderer.setSize(w, h);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
      }
    }
    this.controls?.update();
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  setCameraPreset(preset: 'front' | 'quarter' | 'wide' | 'close-up'): void {
    if (preset === 'front') {
      this.camera.position.set(0, 1.8, 5.2);
    } else if (preset === 'quarter') {
      this.camera.position.set(3.8, 2.6, 5.0);
    } else if (preset === 'wide') {
      this.camera.position.set(0, 3.2, 8.8);
    } else {
      this.camera.position.set(0, 1.55, 2.6);
    }
    this.controls?.target.set(0, 1, 0);
    this.controls?.update();
  }

  dispose(): void {
    this.controls?.dispose();
    this.loadedModels.forEach((item) => {
      item.root.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const m = c as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    });
    this.loadedModels.clear();
    this.envMap?.dispose();
    this.floorMesh.geometry.dispose();
    (this.floorMesh.material as THREE.Material).dispose();
    this.renderer?.dispose();
    this.renderer = null;
    this.host = null;
  }
}
