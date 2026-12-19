import React, { useState } from 'react';
import { Activity, Plus } from 'lucide-react';
import { useStudioStore } from '@/src/store/useStudioStore';

export const PoseActionLibraryView: React.FC = () => {
  const { poses, actions, addAction } = useStudioStore();
  const [tab, setTab] = useState<'actions' | 'poses'>('actions');
  const [newName, setNewName] = useState('');
  const [newDur, setNewDur] = useState(2.0);
  const [newOffsetX, setNewOffsetX] = useState(160);
  const [newOffsetY, setNewOffsetY] = useState(-30);

  const handleCreateAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addAction({
      id: `custom-act-${Date.now()}`,
      name: newName.trim(),
      viName: newName.trim(),
      description: 'Hành động Keyframe tùy chỉnh',
      duration: newDur,
      speed: 1,
      direction: newOffsetX >= 0 ? 'right' : 'left',
      startPose: 'standing',
      endPose: 'standing',
      loop: false,
      compatibleCharacterIds: 'all',
      isCustom: true,
      keyframes: [
        { time: 0, offsetX: 0, offsetY: 0 },
        { time: 0.5, offsetX: newOffsetX / 2, offsetY: newOffsetY },
        { time: 1, offsetX: newOffsetX, offsetY: 0 },
      ],
    });
    setNewName('');
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Pose &amp; Action Library</h1>
          <p className="text-xs text-slate-400 mt-1">
            Thư viện 10 tư thế cơ bản và 20 hành động Keyframe có thể chỉnh sửa, lưu và tái sử dụng.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#131823] border border-slate-800">
          <button
            type="button"
            onClick={() => setTab('actions')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              tab === 'actions' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400'
            }`}
          >
            Action Library ({actions.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('poses')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              tab === 'poses' ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-400'
            }`}
          >
            Pose Library ({poses.length})
          </button>
        </div>
      </div>

      {tab === 'actions' ? (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateAction}
            className="rounded-xl border border-slate-800 bg-[#131823] p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
          >
            <div className="sm:col-span-2">
              <label className="block text-slate-400 mb-1">Tên hành động mới</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ví dụ: Lướt tới nhẹ"
                className="w-full rounded border border-slate-700 bg-[#0b0d12] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Thời lượng (s)</label>
              <input
                type="number"
                step={0.2}
                value={newDur}
                onChange={(e) => setNewDur(Number(e.target.value) || 1.5)}
                className="w-full rounded border border-slate-700 bg-[#0b0d12] px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Dịch chuyển X / Y</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  value={newOffsetX}
                  onChange={(e) => setNewOffsetX(Number(e.target.value) || 0)}
                  className="w-1/2 rounded border border-slate-700 bg-[#0b0d12] px-2 py-2 text-white font-mono"
                />
                <input
                  type="number"
                  value={newOffsetY}
                  onChange={(e) => setNewOffsetY(Number(e.target.value) || 0)}
                  className="w-1/2 rounded border border-slate-700 bg-[#0b0d12] px-2 py-2 text-white font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded bg-amber-500 px-3 py-2 font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Lưu Action</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {actions.map((act) => (
              <div
                key={act.id}
                className="rounded-xl border border-slate-800 bg-[#131823] p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-400" />
                    <span className="text-sm font-semibold text-white">
                      {act.viName} ({act.name})
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">{act.duration}s</span>
                </div>
                <p className="text-xs text-slate-400">{act.description}</p>
                <div className="text-xs text-slate-500 font-mono">
                  {act.startPose} → {act.endPose} · {act.loop ? 'Lặp' : '1 lần'} ·{' '}
                  {act.keyframes.length} keyframes
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {poses.map((pose) => (
            <div
              key={pose.id}
              className="rounded-xl border border-slate-800 bg-[#131823] p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  {pose.viName} ({pose.name})
                </h3>
                <span className="text-xs font-mono text-slate-500">{pose.id}</span>
              </div>
              <p className="text-xs text-slate-400">{pose.description}</p>
              <div className="text-xs text-slate-500 font-mono">
                Body Tilt: {pose.bodyTilt}° · Y Offset: {pose.yOffset}px
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
