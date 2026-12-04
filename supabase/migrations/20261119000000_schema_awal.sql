create extension if not exists "pgcrypto";

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  dihapus_pada timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  nama text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  tipe text not null check (tipe in ('masuk', 'keluar')),
  nominal bigint not null check (nominal > 0),
  kategori_id uuid references public.categories(id),
  tanggal date not null default current_date,
  catatan text,
  sumber text not null check (sumber in ('manual', 'struk', 'split')),
  scan_id uuid,
  split_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;

create policy "pengguna melihat profil sendiri"
  on public.profiles for select
  using (auth.uid() = user_id);

create policy "pengguna mengubah profil sendiri"
  on public.profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "kategori default atau milik pengguna"
  on public.categories for select
  using (owner_id is null or auth.uid() = owner_id);

create policy "pengguna mengelola kategori sendiri"
  on public.categories for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "pengguna mengelola transaksi sendiri"
  on public.transactions for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
