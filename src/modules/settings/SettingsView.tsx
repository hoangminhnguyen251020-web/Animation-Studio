import React, { useState } from 'react';
import {
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  HardDrive,
  LogOut,
  RefreshCw,
  Shield,
  Trash2,
} from 'lucide-react';
import { clear2DImageCache } from '@/src/engines/renderer-2d/PixiStage2DEngine';
import { AssetManager } from '@/src/services/asset-manager/assetManager';
import { useStudioStore } from '@/src/store/useStudioStore';
import schemaSql from '@/supabase/schema.sql?raw';

export const SettingsView: React.FC = () => {
  const {
    activeProject,
    studioMode,
    setStudioMode,
    updateActiveProject,
    assets,
    characters,
    supabaseConfigured,
    supabaseConfigError,
    supabaseUser,
    supabaseSyncStatus,
    supabaseLastSyncAt,
    supabaseMessage,
    supabaseError,
    signInSupabase,
    signUpSupabase,
    signOutSupabase,
    syncWithSupabase,
    pushActiveProjectToSupabase,
    pullFromSupabase,
  } = useStudioStore();

  const [msg, setMsg] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [includeBlobs, setIncludeBlobs] = useState(true);
  const [showSchema, setShowSchema] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const isSyncing = supabaseSyncStatus === 'syncing';

  const handleClearMemoryCaches = () => {
    AssetManager.clearCache();
    clear2DImageCache();
    setMsg('Đã giải phóng bộ nhớ đệm Object URL và Image Texture Cache.');
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      setShowSchema(true);
      setMsg('Không thể sao chép tự động. Vui lòng chọn và sao chép thủ công trong khung SQL.');
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setAuthBusy(true);
    try {
      await signInSupabase(email, password);
      setPassword('');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignUp = async () => {
    if (!email.trim() || password.length < 6) {
      setMsg('Vui lòng nhập email hợp lệ và mật khẩu tối thiểu 6 ký tự để đăng ký.');
      return;
    }
    setAuthBusy(true);
    try {
      await signUpSupabase(email, password);
      setPassword('');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Cài đặt Studio (Settings)</h1>
        <p className="text-xs text-slate-400 mt-1">
          Tùy chỉnh chế độ giao diện, đồng bộ đám mây Supabase tùy chọn và quản lý tài nguyên cục bộ.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
          {msg}
        </div>
      )}

      {/* Supabase Optional Cloud Sync */}
      <div className="rounded-xl border border-slate-800 bg-[#131823] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Cloud className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Liên kết Supabase (Đồng bộ Đám mây tùy chọn)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                IndexedDB vẫn là bộ nhớ chính giúp làm phim ngoại tuyến mượt mà. Supabase chỉ dùng khi bạn muốn sao lưu hoặc đồng bộ dự án giữa nhiều thiết bị.
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-medium ${
              supabaseUser
                ? 'text-emerald-400'
                : supabaseConfigured
                  ? 'text-sky-400'
                  : 'text-slate-400'
            }`}
          >
            {supabaseUser
              ? 'Đã đăng nhập'
              : supabaseConfigured
                ? 'Sẵn sàng đăng nhập'
                : 'Chưa cấu hình biến môi trường'}
          </span>
        </div>

        {supabaseConfigError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {supabaseConfigError}
          </div>
        )}

        {supabaseError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {supabaseError}
          </div>
        )}

        {supabaseMessage && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            {supabaseMessage}
          </div>
        )}

        {!supabaseConfigured ? (
          <div className="rounded-lg border border-slate-800 bg-[#0b0d12] p-4 space-y-2.5 text-xs text-slate-300">
            <div className="font-semibold text-slate-100">Hướng dẫn kết nối Supabase (3 bước):</div>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-400">
              <li>Tạo một dự án trên Supabase và lấy <span className="font-mono text-slate-200">Project URL</span> cùng khóa công khai <span className="font-mono text-slate-200">anon key</span> (tuyệt đối không dùng <span className="font-mono text-rose-300">service_role</span>).</li>
              <li>Sao chép tệp <span className="font-mono text-slate-200">supabase/schema.sql</span> bên dưới và chạy trong <strong className="text-slate-200">SQL Editor</strong> của Supabase để tạo bảng, RLS và bucket <span className="font-mono text-slate-200">studio-assets</span>.</li>
              <li>Khai báo <span className="font-mono text-amber-300">VITE_SUPABASE_URL</span> và <span className="font-mono text-amber-300">VITE_SUPABASE_ANON_KEY</span> trong <strong className="text-slate-200">Settings → Secrets</strong> (hoặc tệp <span className="font-mono text-slate-200">.env</span> khi tự triển khai).</li>
            </ol>
          </div>
        ) : !supabaseUser ? (
          <form
            onSubmit={handleSignIn}
            className="rounded-lg border border-slate-800 bg-[#0b0d12] p-4 space-y-3"
          >
            <div className="text-xs font-medium text-slate-200">
              Đăng nhập tài khoản Supabase để bật đồng bộ theo từng người dùng (RLS)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs text-slate-400">
                <span>Email</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-md border border-slate-700 bg-[#131823] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </label>
              <label className="block space-y-1 text-xs text-slate-400">
                <span>Mật khẩu</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="w-full rounded-md border border-slate-700 bg-[#131823] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={authBusy}
                className="rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
              >
                {authBusy ? 'Đang xử lý...' : 'Đăng nhập'}
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignUp()}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
              >
                Đăng ký tài khoản
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-lg border border-slate-800 bg-[#0b0d12] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs">
                <div className="text-slate-200 font-medium">
                  Tài khoản: <span className="text-sky-300">{supabaseUser.email || supabaseUser.id}</span>
                </div>
                <div className="text-slate-400 font-mono tabular-nums">
                  Lần đồng bộ gần nhất:{' '}
                  {supabaseLastSyncAt > 0
                    ? new Date(supabaseLastSyncAt).toLocaleString('vi-VN')
                    : 'Chưa đồng bộ'}
                </div>
              </div>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void signOutSupabase()}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeBlobs}
                onChange={(e) => setIncludeBlobs(e.target.checked)}
              />
              <span>
                Bao gồm tệp tài nguyên ảnh/âm thanh/3D (bỏ qua video &amp; tệp &gt; 25MB)
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void syncWithSupabase({ includeAssetBlobs: includeBlobs })}
                className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Đang đồng bộ...' : 'Đồng bộ tăng dần (Push + Pull)'}</span>
              </button>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void pushActiveProjectToSupabase()}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
              >
                <CloudUpload className="w-3.5 h-3.5 text-amber-400" />
                <span>Đẩy dự án đang mở</span>
              </button>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void pullFromSupabase({ includeAssetBlobs: includeBlobs })}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
              >
                <CloudDownload className="w-3.5 h-3.5 text-sky-400" />
                <span>Kéo bản mới từ Cloud</span>
              </button>
            </div>
            <div className="text-[11px] text-slate-500">
              Cần tải lại toàn bộ thay đổi trước đây?{' '}
              <button
                type="button"
                disabled={isSyncing}
                onClick={() =>
                  void syncWithSupabase({ includeAssetBlobs: includeBlobs, forceFull: true })
                }
                className="text-sky-400 hover:underline disabled:opacity-50"
              >
                Chạy đồng bộ đầy đủ (Force Full)
              </button>
            </div>
          </div>
        )}

        {/* Copyable SQL Migration Schema */}
        <div className="border-t border-slate-800 pt-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSchema((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              <Database className="w-3.5 h-3.5 text-sky-400" />
              <span>
                {showSchema ? 'Ẩn tệp SQL khởi tạo' : 'Xem tệp SQL khởi tạo (supabase/schema.sql)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
            >
              {copiedSql ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedSql ? 'Đã sao chép SQL' : 'Sao chép SQL'}</span>
            </button>
          </div>
          {showSchema && (
            <pre className="max-h-72 overflow-auto rounded-lg border border-slate-800 bg-[#0b0d12] p-3 text-[11px] leading-relaxed text-slate-300 font-mono">
              {schemaSql}
            </pre>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#131823] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-white">Chế độ giao diện làm việc</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setStudioMode('easy')}
            className={`rounded-lg border p-4 text-left ${
              studioMode === 'easy'
                ? 'border-amber-500 bg-amber-500/10'
                : 'border-slate-800 bg-[#0b0d12]'
            }`}
          >
            <div className="text-sm font-semibold text-white">EASY STUDIO</div>
            <div className="text-xs text-slate-400 mt-1">
              Giao diện tinh gọn, hướng dẫn từng bước cho người mới tạo phim nhanh.
            </div>
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('pro')}
            className={`rounded-lg border p-4 text-left ${
              studioMode === 'pro'
                ? 'border-sky-500 bg-sky-500/10'
                : 'border-slate-800 bg-[#0b0d12]'
            }`}
          >
            <div className="text-sm font-semibold text-white">PROFESSIONAL STUDIO</div>
            <div className="text-xs text-slate-400 mt-1">
              Hiển thị đầy đủ 13 Track Timeline, Keyframe, 2D/3D Rigging, Camera và Audio Mixer.
            </div>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#131823] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Low Performance Mode &amp; Bộ nhớ</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Giảm tải hiệu ứng đồ họa trên thiết bị cấu hình thấp hoặc trình duyệt di động.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={activeProject.lowPerformanceMode}
              onChange={(e) =>
                updateActiveProject((p) => ({
                  ...p,
                  lowPerformanceMode: e.target.checked,
                }))
              }
            />
            <span>Bật Low Performance Mode</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
          <div className="rounded-lg border border-slate-800 bg-[#0b0d12] p-3">
            <div className="flex items-center gap-1.5 text-slate-400">
              <HardDrive className="w-3.5 h-3.5" />
              <span>Tài nguyên đang nạp</span>
            </div>
            <div className="mt-1 text-base font-bold text-white font-mono">
              {assets.length} assets · {characters.length} chars
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b0d12] p-3">
            <div className="flex items-center gap-1.5 text-slate-400">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Object URL Cache</span>
            </div>
            <div className="mt-1 text-base font-bold text-white font-mono">
              {AssetManager.estimateCacheCount()} active handles
            </div>
          </div>
          <div className="flex items-center">
            <button
              type="button"
              onClick={handleClearMemoryCaches}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              <Trash2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Giải phóng Texture Cache</span>
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#131823] p-5 flex items-start gap-3 text-xs text-slate-400">
        <Shield className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-200">Cam kết Vận hành Độc lập &amp; Bảo mật:</strong> Toàn bộ quy trình phân tích kịch bản, khớp biểu cảm/tư thế/hành động, dựng 2D/3D/Hybrid, trộn âm thanh và xuất video chạy hoàn toàn trên trình duyệt bằng JavaScript/TypeScript, IndexedDB, PixiJS, Three.js, Web Audio API và WebCodecs — không gọi bất kỳ AI API nào. Liên kết Supabase hoàn toàn tùy chọn và chỉ dùng khóa công khai cùng phân quyền RLS theo tài khoản người dùng.
        </div>
      </div>
    </div>
  );
};
