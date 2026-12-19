-- ============================================================================
-- ANIMATION STUDIO — Supabase PostgreSQL Schema & Storage RLS
-- Chạy tệp SQL này một lần trong Supabase Dashboard -> SQL Editor.
-- Không yêu cầu Service Role Key ở frontend; mọi quyền được bảo vệ bởi RLS.
-- ============================================================================

-- 1. Hàm tự động cập nhật updated_at (epoch ms hoặc timestamptz)
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Bảng Dự án (studio_projects)
create table if not exists public.studio_projects (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (user_id, id),
  name text not null,
  movie_type text not null default '2d',
  schema_version integer not null default 1,
  client_updated_at bigint not null default 0,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_studio_projects_user_updated
  on public.studio_projects (user_id, updated_at desc);

drop trigger if exists trg_studio_projects_updated_at on public.studio_projects;
create trigger trg_studio_projects_updated_at
  before update on public.studio_projects
  for each row execute function public.handle_updated_at();

alter table public.studio_projects enable row level security;

drop policy if exists "projects_select_own" on public.studio_projects;
create policy "projects_select_own"
  on public.studio_projects for select
  using (auth.uid() = user_id);

drop policy if exists "projects_insert_own" on public.studio_projects;
create policy "projects_insert_own"
  on public.studio_projects for insert
  with check (auth.uid() = user_id);

drop policy if exists "projects_update_own" on public.studio_projects;
create policy "projects_update_own"
  on public.studio_projects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "projects_delete_own" on public.studio_projects;
create policy "projects_delete_own"
  on public.studio_projects for delete
  using (auth.uid() = user_id);

-- 3. Bảng Nhân vật dùng chung (studio_characters)
create table if not exists public.studio_characters (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (user_id, id),
  name text not null,
  type text not null default '2d',
  client_updated_at bigint not null default 0,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_studio_characters_user_updated
  on public.studio_characters (user_id, updated_at desc);

drop trigger if exists trg_studio_characters_updated_at on public.studio_characters;
create trigger trg_studio_characters_updated_at
  before update on public.studio_characters
  for each row execute function public.handle_updated_at();

alter table public.studio_characters enable row level security;

drop policy if exists "characters_select_own" on public.studio_characters;
create policy "characters_select_own"
  on public.studio_characters for select
  using (auth.uid() = user_id);

drop policy if exists "characters_insert_own" on public.studio_characters;
create policy "characters_insert_own"
  on public.studio_characters for insert
  with check (auth.uid() = user_id);

drop policy if exists "characters_update_own" on public.studio_characters;
create policy "characters_update_own"
  on public.studio_characters for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "characters_delete_own" on public.studio_characters;
create policy "characters_delete_own"
  on public.studio_characters for delete
  using (auth.uid() = user_id);

-- 4. Bảng Metadata Tài nguyên (studio_assets)
-- Lưu metadata & đường dẫn Supabase Storage; không lưu video render lớn mặc định.
create table if not exists public.studio_assets (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (user_id, id),
  name text not null,
  kind text not null,
  mime_type text not null,
  size bigint not null default 0,
  storage_path text,
  client_updated_at bigint not null default 0,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_studio_assets_user_updated
  on public.studio_assets (user_id, updated_at desc);

drop trigger if exists trg_studio_assets_updated_at on public.studio_assets;
create trigger trg_studio_assets_updated_at
  before update on public.studio_assets
  for each row execute function public.handle_updated_at();

alter table public.studio_assets enable row level security;

drop policy if exists "assets_select_own" on public.studio_assets;
create policy "assets_select_own"
  on public.studio_assets for select
  using (auth.uid() = user_id);

drop policy if exists "assets_insert_own" on public.studio_assets;
create policy "assets_insert_own"
  on public.studio_assets for insert
  with check (auth.uid() = user_id);

drop policy if exists "assets_update_own" on public.studio_assets;
create policy "assets_update_own"
  on public.studio_assets for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "assets_delete_own" on public.studio_assets;
create policy "assets_delete_own"
  on public.studio_assets for delete
  using (auth.uid() = user_id);

-- 5. Storage Bucket riêng tư cho ảnh nhân vật, bối cảnh, đạo cụ, âm thanh & mô hình 3D
insert into storage.buckets (id, name, public, file_size_limit)
values ('studio-assets', 'studio-assets', false, 26214400) -- giới hạn 25MB/tệp
on conflict (id) do nothing;

drop policy if exists "studio_assets_storage_select" on storage.objects;
create policy "studio_assets_storage_select"
  on storage.objects for select
  using (bucket_id = 'studio-assets' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "studio_assets_storage_insert" on storage.objects;
create policy "studio_assets_storage_insert"
  on storage.objects for insert
  with check (bucket_id = 'studio-assets' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "studio_assets_storage_update" on storage.objects;
create policy "studio_assets_storage_update"
  on storage.objects for update
  using (bucket_id = 'studio-assets' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'studio-assets' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "studio_assets_storage_delete" on storage.objects;
create policy "studio_assets_storage_delete"
  on storage.objects for delete
  using (bucket_id = 'studio-assets' and (storage.foldername(name))[1] = auth.uid()::text);
