import React, { useState } from 'react';
import { Plus, Smile } from 'lucide-react';
import { useStudioStore } from '@/src/store/useStudioStore';

export const ExpressionLibraryView: React.FC = () => {
  const { expressions, addExpression } = useStudioStore();
  const [name, setName] = useState('');
  const [viName, setViName] = useState('');
  const [eyebrowAngle, setEyebrowAngle] = useState(5);
  const [eyeOpen, setEyeOpen] = useState(1);
  const [mouthCurve, setMouthCurve] = useState(0.5);
  const [mouthOpen, setMouthOpen] = useState(0.1);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addExpression({
      id: `custom-expr-${Date.now()}`,
      name: name.trim(),
      viName: viName.trim() || name.trim(),
      description: 'Biểu cảm tùy chỉnh do người dùng cấu hình',
      intensity: 0.85,
      duration: 2.0,
      compatibleCharacterIds: 'all',
      isCustom: true,
      faceConfig: { eyebrowAngle, eyeOpen, mouthCurve, mouthOpen },
    });
    setName('');
    setViName('');
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Expression Library — Thư viện Biểu cảm</h1>
        <p className="text-xs text-slate-400 mt-1">
          15 biểu cảm tiêu chuẩn và công cụ tạo biểu cảm khuôn mặt tùy chỉnh (2D Rig / Morph Target 3D).
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-800 bg-[#131823] p-5 space-y-4"
      >
        <div className="text-sm font-semibold text-white">Tạo biểu cảm tùy chỉnh mới</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tên tiếng Anh (vd: Cheeky)"
            className="rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-2 text-white"
          />
          <input
            value={viName}
            onChange={(e) => setViName(e.target.value)}
            placeholder="Tên tiếng Việt (vd: Tinh nghịch)"
            className="rounded-md border border-slate-700 bg-[#0b0d12] px-3 py-2 text-white"
          />
          <label className="text-slate-400">
            Mày ({eyebrowAngle}°)
            <input
              type="range"
              min={-25}
              max={25}
              value={eyebrowAngle}
              onChange={(e) => setEyebrowAngle(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>
          <label className="text-slate-400">
            Độ mở mắt ({eyeOpen.toFixed(1)})
            <input
              type="range"
              min={0.1}
              max={1.4}
              step={0.1}
              value={eyeOpen}
              onChange={(e) => setEyeOpen(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>
          <label className="text-slate-400">
            Độ cong miệng ({mouthCurve.toFixed(1)})
            <input
              type="range"
              min={-1}
              max={1}
              step={0.1}
              value={mouthCurve}
              onChange={(e) => setMouthCurve(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>
          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-2 font-semibold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm biểu cảm</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {expressions.map((expr) => {
          const fc = expr.faceConfig || { eyebrowAngle: 0, eyeOpen: 1, mouthCurve: 0, mouthOpen: 0 };
          return (
            <div
              key={expr.id}
              className="rounded-xl border border-slate-800 bg-[#131823] p-4 flex items-center gap-4"
            >
              {/* Inline SVG face preview */}
              <svg viewBox="0 0 80 80" className="w-16 h-16 shrink-0 rounded-lg bg-[#0b0d12] border border-slate-800">
                <circle cx="40" cy="40" r="28" fill="#fbd3b6" />
                <line
                  x1="22"
                  y1={28 - fc.eyebrowAngle * 0.15}
                  x2="34"
                  y2={28 + fc.eyebrowAngle * 0.15}
                  stroke="#0f172a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <line
                  x1="46"
                  y1={28 + fc.eyebrowAngle * 0.15}
                  x2="58"
                  y2={28 - fc.eyebrowAngle * 0.15}
                  stroke="#0f172a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <ellipse cx="28" cy="36" rx="3.5" ry={Math.max(1, 4.2 * fc.eyeOpen)} fill="#0f172a" />
                <ellipse cx="52" cy="36" rx="3.5" ry={Math.max(1, 4.2 * fc.eyeOpen)} fill="#0f172a" />
                <path
                  d={`M 29 52 Q 40 ${52 + fc.mouthCurve * 10} 51 52`}
                  stroke="#991b1b"
                  strokeWidth="2.5"
                  fill={fc.mouthOpen > 0.3 ? '#7f1d1d' : 'none'}
                  strokeLinecap="round"
                />
              </svg>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Smile className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <h3 className="text-sm font-semibold text-white truncate">
                    {expr.viName} ({expr.name})
                  </h3>
                </div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{expr.description}</p>
                <div className="text-xs text-slate-500 font-mono mt-1">
                  ID: {expr.id} · {expr.duration}s
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
