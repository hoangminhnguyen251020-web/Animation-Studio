import React, { useState } from 'react';
import { Image as ImageIcon, Package, Search, Trash2, Upload } from 'lucide-react';
import { AssetManager } from '@/src/services/asset-manager/assetManager';
import { useStudioStore } from '@/src/store/useStudioStore';
import type { AssetKind, AssetRecord } from '@/src/types/studio';

interface Props {
  initialFilter?: 'background' | 'all';
}

export const BackgroundAssetStudioView: React.FC<Props> = ({ initialFilter = 'all' }) => {
  const { assets, addAsset, removeAsset } = useStudioStore();
  const [filterKind, setFilterKind] = useState<'all' | AssetKind>(
    initialFilter === 'background' ? 'background' : 'all',
  );
  const [search, setSearch] = useState('');
  const [uploadKind, setUploadKind] = useState<AssetKind>(
    initialFilter === 'background' ? 'background' : 'prop',
  );
  const [uploadTags, setUploadTags] = useState('');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      const id = `asset-${uploadKind}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const record: AssetRecord = {
        id,
        name: file.name.replace(/\.[^.]+$/, ''),
        kind: uploadKind,
        mimeType: file.type || 'image/png',
        size: file.size,
        createdAt: Date.now(),
        tags: [
          file.name.toLowerCase(),
          ...uploadTags
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean),
        ],
        category: uploadKind === 'background' ? 'Tải lên' : 'Đạo cụ tải lên',
        blob: file,
        metadata: {
          hasTransparency: file.type === 'image/png' || file.type === 'image/svg+xml',
        },
      };
      await addAsset(record);
    }
    e.target.value = '';
  };

  const filtered = assets.filter((a) => {
    if (filterKind !== 'all' && a.kind !== filterKind) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        a.name.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            {initialFilter === 'background'
              ? 'Background Studio — Bối cảnh Sân khấu'
              : 'Asset Library — Thư viện Tài nguyên'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Quản lý bối cảnh, đạo cụ, nhân vật và tệp âm thanh lưu cục bộ trong IndexedDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={uploadKind}
            onChange={(e) => setUploadKind(e.target.value as AssetKind)}
            className="rounded-lg border border-slate-700 bg-[#0b0d12] px-3 py-2 text-xs text-white"
          >
            <option value="background">Bối cảnh (Background)</option>
            <option value="prop">Đạo cụ (Prop)</option>
            <option value="effect">Hiệu ứng (Effect)</option>
            <option value="audio">Âm thanh (MP3/WAV)</option>
          </select>
          <input
            value={uploadTags}
            onChange={(e) => setUploadTags(e.target.value)}
            placeholder="Từ khóa (vd: bàn, phòng)"
            className="w-40 rounded-lg border border-slate-700 bg-[#0b0d12] px-2.5 py-2 text-xs text-white"
          />
          <label className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 cursor-pointer hover:bg-amber-400">
            <Upload className="w-3.5 h-3.5" />
            <span>Tải tài nguyên lên</span>
            <input
              type="file"
              multiple
              accept="image/*,audio/*"
              className="hidden"
              onChange={handleUpload}
            />
          </label>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#131823] border border-slate-800">
          {([
            { id: 'all', label: 'Tất cả' },
            { id: 'background', label: 'Bối cảnh' },
            { id: 'prop', label: 'Đạo cụ' },
            { id: 'character-2d', label: 'Nhân vật 2D' },
            { id: 'character-3d', label: 'Mô hình 3D' },
            { id: 'audio', label: 'Âm thanh' },
          ] as const).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterKind(f.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                filterKind === f.id
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên hoặc từ khóa..."
            className="w-60 rounded-lg border border-slate-800 bg-[#131823] pl-8 pr-3 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Asset Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map((asset) => {
          const url = AssetManager.getAssetUrl(asset);
          const isImage = asset.mimeType.startsWith('image/');
          return (
            <div
              key={asset.id}
              className="rounded-xl border border-slate-800 bg-[#131823] overflow-hidden flex flex-col"
            >
              <div className="h-32 bg-[#0b0d12] flex items-center justify-center overflow-hidden border-b border-slate-800">
                {isImage && url ? (
                  <img
                    src={url}
                    alt={asset.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-slate-500">
                    {asset.kind === 'background' ? (
                      <ImageIcon className="w-6 h-6" />
                    ) : (
                      <Package className="w-6 h-6" />
                    )}
                    <span className="text-xs font-mono uppercase">{asset.kind}</span>
                  </div>
                )}
              </div>

              <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-white truncate">{asset.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">
                    {asset.kind} · {asset.isBuiltIn ? 'Mặc định' : 'Người dùng tải lên'}
                  </div>
                </div>
                {!asset.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => void removeAsset(asset.id)}
                    className="self-end flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Xóa</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
