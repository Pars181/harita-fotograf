-- Supabase > SQL Editor bölümünde bu dosyanın tamamını çalıştır.

create extension if not exists pgcrypto;

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 600),
  memory_date date not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.memory_photos (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories(id) on delete cascade,
  storage_path text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.memories enable row level security;
alter table public.memory_photos enable row level security;

-- Giriş yapan iki kullanıcı tüm anıları birlikte görebilir ve düzenleyebilir.
create policy "authenticated users can read memories"
on public.memories for select
to authenticated
using (true);

create policy "authenticated users can add memories"
on public.memories for insert
to authenticated
with check (auth.uid() = created_by);

create policy "authenticated users can update memories"
on public.memories for update
to authenticated
using (true)
with check (true);

create policy "authenticated users can delete memories"
on public.memories for delete
to authenticated
using (true);

create policy "authenticated users can read photos"
on public.memory_photos for select
to authenticated
using (true);

create policy "authenticated users can add photos"
on public.memory_photos for insert
to authenticated
with check (auth.uid() = created_by);

create policy "authenticated users can delete photos"
on public.memory_photos for delete
to authenticated
using (true);

-- Özel fotoğraf bucket'ı.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'memory-photos',
  'memory-photos',
  false,
  15728640,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 15728640,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

create policy "authenticated users can view memory photos"
on storage.objects for select
to authenticated
using (bucket_id = 'memory-photos');

create policy "users can upload to own folder"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'memory-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "authenticated users can delete memory photos"
on storage.objects for delete
to authenticated
using (bucket_id = 'memory-photos');
