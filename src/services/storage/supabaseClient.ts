import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_STORAGE_BUCKET = 'studio-assets';
export const SUPABASE_MAX_ASSET_BYTES = 25 * 1024 * 1024; // 25MB safety cap (no large rendered videos)

export interface SupabaseConfigStatus {
  configured: boolean;
  url: string | null;
  error: string | null;
}

function isServiceRoleKey(key: string): boolean {
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded)) as { role?: string };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

function isValidSupabaseUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:') return true;
    if (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

let cachedClient: SupabaseClient | null = null;
let cachedKeySignature = '';

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const rawUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
  const rawAnonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (!rawUrl || !rawAnonKey) {
    return {
      configured: false,
      url: null,
      error: null,
    };
  }

  if (!isValidSupabaseUrl(rawUrl)) {
    return {
      configured: false,
      url: null,
      error: 'VITE_SUPABASE_URL không hợp lệ. Chỉ chấp nhận HTTPS hoặc http://localhost.',
    };
  }

  if (isServiceRoleKey(rawAnonKey)) {
    return {
      configured: false,
      url: null,
      error:
        'Đã chặn khóa Service Role! Tuyệt đối không đưa Service Role Key vào frontend. Hãy dùng khóa Anon / Publishable Key.',
    };
  }

  return {
    configured: true,
    url: rawUrl,
    error: null,
  };
}

export function getSupabaseClient(): SupabaseClient | null {
  const status = getSupabaseConfigStatus();
  if (!status.configured || !status.url) return null;

  const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const signature = `${status.url}|${anonKey.slice(0, 12)}`;
  if (cachedClient && cachedKeySignature === signature) {
    return cachedClient;
  }

  cachedClient = createClient(status.url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  cachedKeySignature = signature;
  return cachedClient;
}
