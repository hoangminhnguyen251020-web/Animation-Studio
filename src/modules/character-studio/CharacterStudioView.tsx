import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Download,
  Lock,
  Plus,
  Scissors,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  buildComposite3DCharacterGroup,
  exportGroupToGLB,
  inspect3DAssetFile,
  ThreeStage3DEngine,
} from '@/src/engines/renderer-3d/ThreeStage3DEngine';
import { AssetManager } from '@/src/services/asset-manager/assetManager';
import { useStudioStore } from '@/src/store/useStudioStore';
import type {
  AssetRecord,
  Bone2DNode,
  CharacterProfile,
  Modular2DPart,
  Primitive3DPart,
} from '@/src/types/studio';

type CharStudioTab = 'library' | '2d-upload' | '2d-builder' | '2d-rig' | '3d-import' | '3d-builder';

export const CharacterStudioView: React.FC = () => {
  const {
    characters,
    assets,
    expressions,
    poses,
    saveCharacter,
    deleteCharacter,
    addAsset,
  } = useStudioStore();

  const [selectedCharId, setSelectedCharId] = useState<string>(characters[0]?.id || '');
  const [activeTab, setActiveTab] = useState<CharStudioTab>('library');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // 2D image edit helpers (crop / resize / rotate / transparent white removal)
  const [imgRotate, setImgRotate] = useState(0);
  const [imgScale, setImgScale] = useState(1);
  const [cropPadding, setCropPadding] = useState(0);
  const [isSpriteSheet, setIsSpriteSheet] = useState(false);
  const [spriteCols, setSpriteCols] = useState(4);
  const [spriteRows, setSpriteRows] = useState(1);

  // 3D inspector state
  const preview3DHostRef = useRef<HTMLDivElement | null>(null);
  const engine3DRef = useRef<ThreeStage3DEngine | null>(null);
  const [wireframe, setWireframe] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [inspection3D, setInspection3D] = useState<{
    hasSkeleton: boolean;
    boneNames: string[];
    animationClipNames: string[];
    morphTargetNames: string[];
  } | null>(null);

  const selectedChar = characters.find((c) => c.id === selectedCharId) || characters[0];

  // Mount 3D preview when viewing 3D tabs
  useEffect(() => {
    if ((activeTab !== '3d-import' && activeTab !== '3d-builder') || !preview3DHostRef.current) {
      return;
    }
    const engine = new ThreeStage3DEngine();
    engine3DRef.current = engine;
    engine.mount(preview3DHostRef.current, { transparent: false, interactive: true });

    let rafId = 0;
    const tick = () => {
      engine.setOptions({ wireframe, showSkeleton, showGrid: true });
      engine.renderFrame();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      engine.dispose();
      engine3DRef.current = null;
    };
  }, [activeTab, wireframe, showSkeleton]);

  // Sync selected 3D character to preview
  useEffect(() => {
    if (!engine3DRef.current || !selectedChar) return;
    const dummyScene = {
      id: 'preview-3d',
      order: 1,
      name: 'Preview',
      description: '',
      mode: '3d' as const,
      duration: 5,
      backgroundColor: '#0e121b',
      objects: [
        {
          id: 'preview-char',
          name: selectedChar.name,
          kind: 'character' as const,
          dimension: '3d' as const,
          characterId: selectedChar.id,
          assetId: selectedChar.model3DAssetId,
          x: 960,
          y: 680,
          z: 0,
          rotation: 0,
          rotationX: 0,
          rotationZ: 0,
          scaleX: 1,
          scaleY: 1,
          scaleZ: 1,
          opacity: 1,
          layerOrder: 1,
          locked: false,
          visible: true,
          expressionId: 'neutral',
          expressionIntensity: 0.8,
          poseId: 'standing',
          actionIds: [],
          animationSpeed: 1,
          loopAnimation: true,
          keyframes: [],
        },
      ],
      dialogues: [],
      camera: {
        shotType: 'medium' as const,
        x: 0,
        y: 0,
        z: 5,
        zoom: 1,
        targetX: 0,
        targetY: 1,
        targetZ: 0,
        fov: 45,
      },
      lighting: {
        ambientIntensity: 0.65,
        ambientColor: '#e2e8f0',
        keyIntensity: 1.3,
        keyColor: '#fffbeb',
        rimIntensity: 0.7,
        rimColor: '#93c5fd',
        mood: 'daylight' as const,
      },
    };
    void engine3DRef.current.syncScene(dummyScene, assets, characters, 0);
  }, [selectedChar, assets, characters, activeTab]);

  const handleCreateNewCharacter = async (type: '2d' | '3d') => {
    const id = `char-${Date.now()}`;
    const newChar: CharacterProfile = {
      id,
      name: type === '2d' ? 'Nhân vật 2D Mới' : 'Nhân vật 3D Mới',
      type,
      referenceAssetIds: [],
      description: 'Nhân vật tùy chỉnh trong thư viện',
      clothing: 'Trang phục mặc định',
      bodyProportions: { heightScale: 1, widthScale: 1, headRatio: 1 },
      locked: true,
      aliases: [],
      defaultExpressionId: 'neutral',
      defaultPoseId: 'standing',
      expressionAssetMap: {},
      poseAssetMap: {},
      modular2DParts:
        type === '2d'
          ? [
              { id: 'p-head', slot: 'head', shape: 'round', color: '#fbd3b6', x: 0, y: -95, scaleX: 1, scaleY: 1, rotation: 0 },
              { id: 'p-hair', slot: 'hair', shape: 'round', color: '#334155', x: 0, y: -125, scaleX: 1, scaleY: 1, rotation: 0 },
              { id: 'p-eyes', slot: 'eyes', shape: 'round', color: '#0f172a', x: 0, y: -98, scaleX: 1, scaleY: 1, rotation: 0 },
              { id: 'p-nose', slot: 'nose', shape: 'dot', color: '#d99a74', x: 0, y: -88, scaleX: 1, scaleY: 1, rotation: 0 },
              { id: 'p-mouth', slot: 'mouth', shape: 'smile', color: '#991b1b', x: 0, y: -74, scaleX: 1, scaleY: 1, rotation: 0 },
              { id: 'p-body', slot: 'body', shape: 'torso', color: '#0ea5e9', x: 0, y: -10, scaleX: 1, scaleY: 1, rotation: 0 },
              { id: 'p-larm', slot: 'leftArm', shape: 'limb', color: '#fbd3b6', x: -38, y: -35, scaleX: 1, scaleY: 1, rotation: 10 },
              { id: 'p-rarm', slot: 'rightArm', shape: 'limb', color: '#fbd3b6', x: 38, y: -35, scaleX: 1, scaleY: 1, rotation: -10 },
              { id: 'p-lleg', slot: 'leftLeg', shape: 'limb', color: '#1e293b', x: -18, y: 55, scaleX: 1, scaleY: 1, rotation: 0 },
              { id: 'p-rleg', slot: 'rightLeg', shape: 'limb', color: '#1e293b', x: 18, y: 55, scaleX: 1, scaleY: 1, rotation: 0 },
            ]
          : undefined,
      rig2DBones:
        type === '2d'
          ? [
              { id: 'b-root', name: 'Root', parentId: null, x: 0, y: 30, length: 40, rotation: 0, weight: 1, boundPartSlot: 'body' },
              { id: 'b-head', name: 'Đầu', parentId: 'b-root', x: 0, y: -70, length: 45, rotation: 0, weight: 1, boundPartSlot: 'head' },
              { id: 'b-larm', name: 'Tay trái', parentId: 'b-root', x: -34, y: -42, length: 55, rotation: 10, weight: 0.9, boundPartSlot: 'leftArm' },
              { id: 'b-rarm', name: 'Tay phải', parentId: 'b-root', x: 34, y: -42, length: 55, rotation: -10, weight: 0.9, boundPartSlot: 'rightArm' },
            ]
          : undefined,
      primitive3DParts:
        type === '3d'
          ? [
              { id: '3p-head', slot: 'head', geometry: 'sphere', color: '#fbd3b6', roughness: 0.65, metalness: 0.05, position: [0, 1.55, 0], scale: [0.28, 0.3, 0.28], rotation: [0, 0, 0] },
              { id: '3p-body', slot: 'body', geometry: 'capsule', color: '#10b981', roughness: 0.5, metalness: 0.1, position: [0, 0.95, 0], scale: [0.28, 0.38, 0.2], rotation: [0, 0, 0] },
              { id: '3p-larm', slot: 'leftArm', geometry: 'capsule', color: '#fbd3b6', roughness: 0.65, metalness: 0.05, position: [-0.36, 1.0, 0], scale: [0.09, 0.26, 0.09], rotation: [0, 0, 0.2] },
              { id: '3p-rarm', slot: 'rightArm', geometry: 'capsule', color: '#fbd3b6', roughness: 0.65, metalness: 0.05, position: [0.36, 1.0, 0], scale: [0.09, 0.26, 0.09], rotation: [0, 0, -0.2] },
              { id: '3p-lleg', slot: 'leftLeg', geometry: 'cylinder', color: '#334155', roughness: 0.6, metalness: 0.1, position: [-0.14, 0.36, 0], scale: [0.1, 0.65, 0.1], rotation: [0, 0, 0] },
              { id: '3p-rleg', slot: 'rightLeg', geometry: 'cylinder', color: '#334155', roughness: 0.6, metalness: 0.1, position: [0.14, 0.36, 0], scale: [0.1, 0.65, 0.1], rotation: [0, 0, 0] },
            ]
          : undefined,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveCharacter(newChar);
    setSelectedCharId(id);
    setStatusMsg(`Đã tạo nhân vật "${newChar.name}" (ID: ${id}).`);
  };

  const handleUpload2DImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 'original' | 'reference' | 'expression' | 'pose',
    slotKey?: string,
  ) => {
    const file = e.target.files?.[0];
    if (!file || !selectedChar) return;

    const assetId = `asset-2d-${Date.now()}`;
    const record: AssetRecord = {
      id: assetId,
      name: `${selectedChar.name} - ${file.name}`,
      kind: 'character-2d',
      mimeType: file.type || 'image/png',
      size: file.size,
      createdAt: Date.now(),
      tags: [selectedChar.name.toLowerCase()],
      blob: file,
      metadata: {
        hasTransparency: file.type === 'image/png' || file.type === 'image/svg+xml',
        isSpriteSheet,
        cols: isSpriteSheet ? spriteCols : undefined,
        rows: isSpriteSheet ? spriteRows : undefined,
        frameCount: isSpriteSheet ? spriteCols * spriteRows : undefined,
      },
    };
    await addAsset(record);

    const updated: CharacterProfile = { ...selectedChar };
    if (slot === 'original') {
      updated.originalImageAssetId = assetId;
      updated.avatarAssetId = assetId;
    } else if (slot === 'reference') {
      updated.referenceAssetIds = [...updated.referenceAssetIds, assetId];
    } else if (slot === 'expression' && slotKey) {
      updated.expressionAssetMap = { ...updated.expressionAssetMap, [slotKey]: assetId };
    } else if (slot === 'pose' && slotKey) {
      updated.poseAssetMap = { ...updated.poseAssetMap, [slotKey]: assetId };
    }
    await saveCharacter(updated);
    setStatusMsg(`Đã lưu ảnh "${file.name}" gắn với Character ID ${selectedChar.id}.`);
    e.target.value = '';
  };

  // Apply crop / resize / rotate / white-bg transparent processing onto original image
  const handleProcess2DImage = async (removeWhiteBg: boolean) => {
    if (!selectedChar?.originalImageAssetId) {
      setStatusMsg('Vui lòng tải lên ảnh nhân vật 2D trước.');
      return;
    }
    const origAsset = assets.find((a) => a.id === selectedChar.originalImageAssetId);
    const url = AssetManager.getAssetUrl(origAsset);
    if (!url) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((res) => {
      img.onload = () => res();
      img.src = url;
    });

    const w = Math.max(64, Math.round((img.width - cropPadding * 2) * imgScale));
    const h = Math.max(64, Math.round((img.height - cropPadding * 2) * imgScale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.translate(w / 2, h / 2);
    ctx.rotate((imgRotate * Math.PI) / 180);
    ctx.drawImage(
      img,
      cropPadding,
      cropPadding,
      Math.max(10, img.width - cropPadding * 2),
      Math.max(10, img.height - cropPadding * 2),
      -w / 2,
      -h / 2,
      w,
      h,
    );

    if (removeWhiteBg) {
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) {
          data[i + 3] = 0;
        }
      }
      ctx.putImageData(imageData, 0, 0);
    }

    const blob = await new Promise<Blob>((res) =>
      canvas.toBlob((b) => res(b!), 'image/png'),
    );
    const processedId = `asset-2d-proc-${Date.now()}`;
    await addAsset({
      id: processedId,
      name: `${selectedChar.name} (Đã xử lý)`,
      kind: 'character-2d',
      mimeType: 'image/png',
      size: blob.size,
      width: w,
      height: h,
      createdAt: Date.now(),
      tags: [selectedChar.name.toLowerCase()],
      blob,
      metadata: { hasTransparency: true },
    });
    await saveCharacter({
      ...selectedChar,
      originalImageAssetId: processedId,
      avatarAssetId: processedId,
    });
    setStatusMsg('Đã xử lý ảnh (Crop / Resize / Xoay / Tách nền) và cập nhật Character Reference.');
  };

  const handleUpload3DModel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedChar) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    const modelFormat: 'glb' | 'gltf' | 'vrm' | 'obj' =
      ext === 'gltf' ? 'gltf' : ext === 'vrm' ? 'vrm' : ext === 'obj' ? 'obj' : 'glb';

    const assetId = `asset-3d-${Date.now()}`;
    const draftAsset: AssetRecord = {
      id: assetId,
      name: file.name,
      kind: 'character-3d',
      mimeType: file.type || 'model/gltf-binary',
      size: file.size,
      createdAt: Date.now(),
      tags: [selectedChar.name.toLowerCase(), modelFormat],
      blob: file,
      metadata: { modelFormat },
    };

    try {
      const info = await inspect3DAssetFile(draftAsset);
      draftAsset.metadata = {
        ...draftAsset.metadata,
        hasSkeleton: info.hasSkeleton,
        boneNames: info.boneNames,
        animationClipNames: info.animationClipNames,
        morphTargetNames: info.morphTargetNames,
      };
      setInspection3D(info);
      await addAsset(draftAsset);
      await saveCharacter({
        ...selectedChar,
        type: '3d',
        model3DAssetId: assetId,
      });

      if (!info.hasSkeleton) {
        setStatusMsg(
          `Đã nhập "${file.name}" (${info.meshCount} mesh). Lưu ý: Mô hình này CHƯA có Skeleton/Rig xương, chỉ hỗ trợ di chuyển tổng thể. Hãy nhập mô hình đã rig để phát Animation Clips xương.`,
        );
      } else {
        setStatusMsg(
          `Đã nhập "${file.name}" thành công: ${info.boneNames.length} xương, ${info.animationClipNames.length} Animation Clips.`,
        );
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Lỗi đọc mô hình 3D.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportPrimitiveGLB = async () => {
    if (!selectedChar?.primitive3DParts) return;
    const group = buildComposite3DCharacterGroup(selectedChar.primitive3DParts, false);
    const blob = await exportGroupToGLB(group);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedChar.name.replace(/\s+/g, '_')}.glb`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setStatusMsg('Đã xuất mô hình hình khối 3D thành tệp GLB.');
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Character Studio — Quản lý &amp; Tạo Nhân vật</h1>
          <p className="text-xs text-slate-400 mt-1">
            Thư viện dùng chung cho mọi dự án. Mỗi nhân vật có Character ID cố định và hỗ trợ Character Lock giữ nguyên ngoại hình qua các cảnh.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleCreateNewCharacter('2d')}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Nhân vật 2D</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateNewCharacter('3d')}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700"
          >
            <Box className="w-3.5 h-3.5 text-sky-400" />
            <span>+ Nhân vật 3D</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
          {statusMsg}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#131823] border border-slate-800">
        {([
          { id: 'library', label: 'Hồ sơ & Character Lock' },
          { id: '2d-upload', label: 'Ảnh 2D & Biểu cảm/Tư thế' },
          { id: '2d-builder', label: 'Tạo Nhân vật 2D' },
          { id: '2d-rig', label: '2D Bone Rigging' },
          { id: '3d-import', label: 'Nhập 3D (GLB/VRM/OBJ)' },
          { id: '3d-builder', label: 'Tạo 3D Hình khối' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Character List Sidebar */}
        <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#131823] p-4 space-y-2.5 max-h-[620px] overflow-y-auto">
          <div className="text-xs font-semibold text-slate-400 px-1">
            Thư viện nhân vật ({characters.length})
          </div>
          {characters.map((c) => {
            const origAsset = c.originalImageAssetId
              ? assets.find((a) => a.id === c.originalImageAssetId)
              : undefined;
            const thumbUrl = AssetManager.getAssetUrl(origAsset);
            return (
              <div
                key={c.id}
                onClick={() => setSelectedCharId(c.id)}
                className={`cursor-pointer rounded-lg border p-3 flex items-center justify-between gap-3 transition-colors ${
                  selectedChar?.id === c.id
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-slate-800 bg-[#0b0d12] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={c.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-md object-cover bg-slate-900 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-md bg-slate-800 flex items-center justify-center text-xs font-bold text-amber-400 shrink-0">
                      {c.type.toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{c.name}</div>
                    <div className="text-xs text-slate-500 font-mono truncate">{c.id}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {c.locked && <Lock className="w-3.5 h-3.5 text-emerald-400" />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Character Inspector & Workbench */}
        <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#131823] p-5">
          {!selectedChar ? (
            <div className="text-xs text-slate-500">Chọn một nhân vật để chỉnh sửa.</div>
          ) : activeTab === 'library' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <div className="text-xs text-slate-500 font-mono">Character ID: {selectedChar.id}</div>
                  <h2 className="text-base font-bold text-white mt-0.5">{selectedChar.name}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      saveCharacter({ ...selectedChar, locked: !selectedChar.locked })
                    }
                    className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium ${
                      selectedChar.locked
                        ? 'border-emerald-600/50 bg-emerald-950/40 text-emerald-300'
                        : 'border-slate-700 text-slate-300'
                    }`}
                  >
                    {selectedChar.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>{selectedChar.locked ? 'Character Lock: BẬT' : 'Character Lock: TẮT'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (characters.length <= 1) return;
                      void deleteCharacter(selectedChar.id);
                    }}
                    className="p-2 rounded-md border border-rose-900/40 text-rose-400 hover:bg-rose-950/40"
                    title="Xóa nhân vật"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Tên nhân vật</label>
                  <input
                    value={selectedChar.name}
                    onChange={(e) =>
                      saveCharacter({ ...selectedChar, name: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Từ khóa nhận diện trong kịch bản (cách nhau bằng dấu phẩy)
                  </label>
                  <input
                    value={selectedChar.aliases.join(', ')}
                    onChange={(e) =>
                      saveCharacter({
                        ...selectedChar,
                        aliases: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Trang phục &amp; Đặc điểm nhận dạng</label>
                <input
                  value={selectedChar.clothing}
                  onChange={(e) =>
                    saveCharacter({ ...selectedChar, clothing: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Mô tả chi tiết</label>
                <textarea
                  rows={2}
                  value={selectedChar.description}
                  onChange={(e) =>
                    saveCharacter({ ...selectedChar, description: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Tỷ lệ cao</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.5}
                    max={2}
                    value={selectedChar.bodyProportions.heightScale}
                    onChange={(e) =>
                      saveCharacter({
                        ...selectedChar,
                        bodyProportions: {
                          ...selectedChar.bodyProportions,
                          heightScale: Number(e.target.value) || 1,
                        },
                      })
                    }
                    className="w-full rounded-md border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Tỷ lệ rộng</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.5}
                    max={2}
                    value={selectedChar.bodyProportions.widthScale}
                    onChange={(e) =>
                      saveCharacter({
                        ...selectedChar,
                        bodyProportions: {
                          ...selectedChar.bodyProportions,
                          widthScale: Number(e.target.value) || 1,
                        },
                      })
                    }
                    className="w-full rounded-md border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Tỷ lệ đầu</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.5}
                    max={2}
                    value={selectedChar.bodyProportions.headRatio}
                    onChange={(e) =>
                      saveCharacter({
                        ...selectedChar,
                        bodyProportions: {
                          ...selectedChar.bodyProportions,
                          headRatio: Number(e.target.value) || 1,
                        },
                      })
                    }
                    className="w-full rounded-md border border-slate-700 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
              </div>
            </div>
          ) : activeTab === '2d-upload' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-white">
                  Tải &amp; Chỉnh sửa Ảnh Nhân vật 2D (PNG, JPG, WebP, SVG, Sprite Sheet)
                </h2>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSpriteSheet}
                    onChange={(e) => setIsSpriteSheet(e.target.checked)}
                  />
                  <span>Là Sprite Sheet</span>
                </label>
              </div>

              {isSpriteSheet && (
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-400">Số cột:</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={spriteCols}
                    onChange={(e) => setSpriteCols(Number(e.target.value) || 4)}
                    className="w-16 rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white font-mono"
                  />
                  <span className="text-slate-400">Số hàng:</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={spriteRows}
                    onChange={(e) => setSpriteRows(Number(e.target.value) || 1)}
                    className="w-16 rounded border border-slate-700 bg-[#0b0d12] px-2 py-1 text-white font-mono"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-[#0b0d12] p-4 cursor-pointer hover:border-amber-500">
                  <Upload className="w-5 h-5 text-amber-400 mb-1.5" />
                  <span className="text-xs font-medium text-white">Tải Ảnh Gốc Nhân Vật (Original)</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUpload2DImage(e, 'original')}
                  />
                </label>
                <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-[#0b0d12] p-4 cursor-pointer hover:border-sky-500">
                  <Plus className="w-5 h-5 text-sky-400 mb-1.5" />
                  <span className="text-xs font-medium text-white">Thêm Ảnh Tham Chiếu (Reference)</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUpload2DImage(e, 'reference')}
                  />
                </label>
              </div>

              {selectedChar.originalImageAssetId && (
                <div className="rounded-lg border border-slate-800 bg-[#0b0d12] p-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-300">
                    Công cụ Crop / Resize / Rotate / Tách nền trắng (Transparent Background)
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-slate-400">Xoay ({imgRotate}°):</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={imgRotate}
                        onChange={(e) => setImgRotate(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                    <div>
                      <span className="text-slate-400">Tỷ lệ ({imgScale.toFixed(2)}x):</span>
                      <input
                        type="range"
                        min={0.3}
                        max={2}
                        step={0.05}
                        value={imgScale}
                        onChange={(e) => setImgScale(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                    <div>
                      <span className="text-slate-400">Cắt viền ({cropPadding}px):</span>
                      <input
                        type="range"
                        min={0}
                        max={120}
                        value={cropPadding}
                        onChange={(e) => setCropPadding(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleProcess2DImage(false)}
                      className="flex items-center gap-1 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span>Áp dụng Crop / Resize / Rotate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleProcess2DImage(true)}
                      className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                    >
                      Tách nền trắng (Transparent PNG)
                    </button>
                  </div>
                </div>
              )}

              {/* Bind images to specific expressions / poses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-300">Gắn ảnh theo Biểu cảm</div>
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    {expressions.slice(0, 8).map((ex) => (
                      <div key={ex.id} className="flex items-center justify-between text-xs bg-[#0b0d12] px-2.5 py-1.5 rounded border border-slate-800">
                        <span className="text-slate-300">{ex.viName}</span>
                        <label className="text-sky-400 cursor-pointer hover:underline">
                          {selectedChar.expressionAssetMap[ex.id] ? 'Đã gắn (Đổi)' : 'Tải ảnh'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleUpload2DImage(e, 'expression', ex.id)}
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-300">Gắn ảnh theo Tư thế</div>
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    {poses.slice(0, 8).map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-xs bg-[#0b0d12] px-2.5 py-1.5 rounded border border-slate-800">
                        <span className="text-slate-300">{p.viName}</span>
                        <label className="text-amber-400 cursor-pointer hover:underline">
                          {selectedChar.poseAssetMap[p.id] ? 'Đã gắn (Đổi)' : 'Tải ảnh'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleUpload2DImage(e, 'pose', p.id)}
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : activeTab === '2d-builder' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Trình tạo Nhân vật 2D phân lớp (Head, Eyes, Nose, Mouth, Hair, Body, Arms, Legs, Clothing)
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
                {(selectedChar.modular2DParts || []).map((part: Modular2DPart) => (
                  <div key={part.id} className="rounded-lg border border-slate-800 bg-[#0b0d12] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white capitalize">{part.slot}</span>
                      <input
                        type="color"
                        value={part.color}
                        onChange={(e) => {
                          const parts = (selectedChar.modular2DParts || []).map((p) =>
                            p.id === part.id ? { ...p, color: e.target.value } : p,
                          );
                          void saveCharacter({ ...selectedChar, modular2DParts: parts });
                        }}
                        className="w-7 h-5 rounded cursor-pointer bg-transparent"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <label className="text-slate-400">
                        X
                        <input
                          type="number"
                          value={part.x}
                          onChange={(e) => {
                            const parts = (selectedChar.modular2DParts || []).map((p) =>
                              p.id === part.id ? { ...p, x: Number(e.target.value) || 0 } : p,
                            );
                            void saveCharacter({ ...selectedChar, modular2DParts: parts });
                          }}
                          className="w-full rounded border border-slate-800 bg-[#131823] px-1.5 py-1 text-white font-mono"
                        />
                      </label>
                      <label className="text-slate-400">
                        Y
                        <input
                          type="number"
                          value={part.y}
                          onChange={(e) => {
                            const parts = (selectedChar.modular2DParts || []).map((p) =>
                              p.id === part.id ? { ...p, y: Number(e.target.value) || 0 } : p,
                            );
                            void saveCharacter({ ...selectedChar, modular2DParts: parts });
                          }}
                          className="w-full rounded border border-slate-800 bg-[#131823] px-1.5 py-1 text-white font-mono"
                        />
                      </label>
                      <label className="text-slate-400">
                        Scale
                        <input
                          type="number"
                          step={0.1}
                          value={part.scaleX}
                          onChange={(e) => {
                            const v = Number(e.target.value) || 1;
                            const parts = (selectedChar.modular2DParts || []).map((p) =>
                              p.id === part.id ? { ...p, scaleX: v, scaleY: v } : p,
                            );
                            void saveCharacter({ ...selectedChar, modular2DParts: parts });
                          }}
                          className="w-full rounded border border-slate-800 bg-[#131823] px-1.5 py-1 text-white font-mono"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === '2d-rig' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">2D Bone Rigging (Phân cấp khớp &amp; Trọng số)</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Lưu ý: Nếu dùng ảnh PNG phẳng, hệ thống không giả lập điều khiển từng bộ phận — cần ảnh phân lớp hoặc dùng nhân vật 2D phân lớp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const newBone: Bone2DNode = {
                      id: `bone-${Date.now()}`,
                      name: `Khớp mới ${(selectedChar.rig2DBones?.length || 0) + 1}`,
                      parentId: selectedChar.rig2DBones?.[0]?.id || null,
                      x: 0,
                      y: 0,
                      length: 45,
                      rotation: 0,
                      weight: 1,
                      boundPartSlot: 'body',
                    };
                    void saveCharacter({
                      ...selectedChar,
                      rig2DBones: [...(selectedChar.rig2DBones || []), newBone],
                    });
                  }}
                  className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
                >
                  + Thêm Bone
                </button>
              </div>

              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {(selectedChar.rig2DBones || []).map((bone) => (
                  <div key={bone.id} className="rounded-lg border border-slate-800 bg-[#0b0d12] p-3 grid grid-cols-1 sm:grid-cols-4 gap-3 items-center text-xs">
                    <div>
                      <div className="font-semibold text-white">{bone.name}</div>
                      <div className="text-slate-500">Gắn: {bone.boundPartSlot || 'Chưa gắn'}</div>
                    </div>
                    <label className="text-slate-400">
                      Xoay ({bone.rotation}°)
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={bone.rotation}
                        onChange={(e) => {
                          const bones = (selectedChar.rig2DBones || []).map((b) =>
                            b.id === bone.id ? { ...b, rotation: Number(e.target.value) } : b,
                          );
                          void saveCharacter({ ...selectedChar, rig2DBones: bones });
                        }}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="text-slate-400">
                      Weight ({bone.weight.toFixed(1)})
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.1}
                        value={bone.weight}
                        onChange={(e) => {
                          const bones = (selectedChar.rig2DBones || []).map((b) =>
                            b.id === bone.id ? { ...b, weight: Number(e.target.value) } : b,
                          );
                          void saveCharacter({ ...selectedChar, rig2DBones: bones });
                        }}
                        className="w-full accent-sky-500"
                      />
                    </label>
                    <select
                      value={bone.boundPartSlot || ''}
                      onChange={(e) => {
                        const bones = (selectedChar.rig2DBones || []).map((b) =>
                          b.id === bone.id ? { ...b, boundPartSlot: e.target.value } : b,
                        );
                        void saveCharacter({ ...selectedChar, rig2DBones: bones });
                      }}
                      className="rounded border border-slate-700 bg-[#131823] px-2 py-1 text-white"
                    >
                      <option value="head">Head</option>
                      <option value="body">Body</option>
                      <option value="leftArm">Left Arm</option>
                      <option value="rightArm">Right Arm</option>
                      <option value="leftLeg">Left Leg</option>
                      <option value="rightLeg">Right Leg</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === '3d-import' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">
                  3D Character Viewer (GLB / GLTF / VRM / OBJ)
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWireframe(!wireframe)}
                    className={`rounded px-2.5 py-1 text-xs border ${
                      wireframe ? 'border-amber-500 text-amber-300' : 'border-slate-700 text-slate-300'
                    }`}
                  >
                    Wireframe
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSkeleton(!showSkeleton)}
                    className={`rounded px-2.5 py-1 text-xs border ${
                      showSkeleton ? 'border-emerald-500 text-emerald-300' : 'border-slate-700 text-slate-300'
                    }`}
                  >
                    Skeleton
                  </button>
                  <label className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer hover:bg-amber-400">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Nhập GLB / GLTF / VRM / OBJ</span>
                    <input
                      type="file"
                      accept=".glb,.gltf,.vrm,.obj"
                      className="hidden"
                      onChange={handleUpload3DModel}
                    />
                  </label>
                </div>
              </div>

              <div
                ref={preview3DHostRef}
                className="w-full h-[300px] rounded-lg border border-slate-800 bg-[#090c12] overflow-hidden"
              />

              {inspection3D && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-[#0b0d12] p-3">
                    <div className="text-slate-400">Trạng thái Rig / Skeleton</div>
                    <div className={`mt-1 font-semibold ${inspection3D.hasSkeleton ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {inspection3D.hasSkeleton
                        ? `Có Skeleton (${inspection3D.boneNames.length} xương)`
                        : 'Chưa có Skeleton (Mô hình tĩnh)'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0b0d12] p-3">
                    <div className="text-slate-400">Animation Clips</div>
                    <div className="mt-1 text-white font-mono">
                      {inspection3D.animationClipNames.length > 0
                        ? inspection3D.animationClipNames.join(', ')
                        : 'Không có clip nhúng'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0b0d12] p-3">
                    <div className="text-slate-400">Morph Targets / Blend Shapes</div>
                    <div className="mt-1 text-white font-mono">
                      {inspection3D.morphTargetNames.length > 0
                        ? inspection3D.morphTargetNames.join(', ')
                        : 'Không có'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Tạo Nhân vật 3D Cơ bản từ Hình khối (Sphere, Box, Cylinder, Capsule, Cone)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Công cụ lắp ghép hình khối cơ bản để dựng nhanh nhân vật 3D và xuất ra tệp GLB bằng GLTFExporter.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportPrimitiveGLB}
                  className="flex items-center gap-1.5 rounded-md bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Xuất GLB</span>
                </button>
              </div>

              <div
                ref={preview3DHostRef}
                className="w-full h-[240px] rounded-lg border border-slate-800 bg-[#090c12] overflow-hidden"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[210px] overflow-y-auto pr-1">
                {(selectedChar.primitive3DParts || []).map((part: Primitive3DPart) => (
                  <div key={part.id} className="rounded-lg border border-slate-800 bg-[#0b0d12] p-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white capitalize w-20">{part.slot}</span>
                    <select
                      value={part.geometry}
                      onChange={(e) => {
                        const next = (selectedChar.primitive3DParts || []).map((p) =>
                          p.id === part.id
                            ? { ...p, geometry: e.target.value as Primitive3DPart['geometry'] }
                            : p,
                        );
                        void saveCharacter({ ...selectedChar, primitive3DParts: next });
                      }}
                      className="rounded border border-slate-700 bg-[#131823] px-2 py-1 text-white"
                    >
                      <option value="sphere">Sphere</option>
                      <option value="box">Box</option>
                      <option value="cylinder">Cylinder</option>
                      <option value="capsule">Capsule</option>
                      <option value="cone">Cone</option>
                    </select>
                    <input
                      type="color"
                      value={part.color}
                      onChange={(e) => {
                        const next = (selectedChar.primitive3DParts || []).map((p) =>
                          p.id === part.id ? { ...p, color: e.target.value } : p,
                        );
                        void saveCharacter({ ...selectedChar, primitive3DParts: next });
                      }}
                      className="w-7 h-6 rounded bg-transparent cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
