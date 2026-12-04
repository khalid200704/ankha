insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipt-scans',
  'receipt-scans',
  false,
  8388608,
  array['image/jpeg', 'image/png', 'image/heic', 'image/heif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table public.scan_usage (
  owner_id uuid not null references auth.users(id) on delete cascade,
  periode text not null,
  digunakan integer not null default 0 check (digunakan >= 0),
  primary key (owner_id, periode)
);

alter table public.scan_usage enable row level security;

create policy "pengguna melihat kuota pindai sendiri"
  on public.scan_usage for select
  using (auth.uid() = owner_id);

create table public.receipt_scans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  status text not null check (status in ('memuat', 'berhasil', 'gagal')),
  toko text,
  tanggal date,
  total bigint check (total is null or total > 0),
  hasil jsonb,
  error_code text,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transactions
  add constraint transactions_scan_id_fkey
  foreign key (scan_id) references public.receipt_scans(id) on delete set null;

alter table public.receipt_scans enable row level security;

create policy "pengguna mengelola pindai sendiri"
  on public.receipt_scans for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create or replace function public.consume_scan_quota(p_owner_id uuid)
returns table(digunakan integer, tersisa integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_periode text := to_char(now(), 'YYYY-MM');
  v_limit integer := 30;
  v_digunakan integer;
begin
  if auth.uid() is null or auth.uid() != p_owner_id then
    raise exception 'pemilik kuota tidak valid';
  end if;

  insert into public.scan_usage(owner_id, periode, digunakan)
  values (p_owner_id, v_periode, 1)
  on conflict (owner_id, periode)
  do update set digunakan = public.scan_usage.digunakan + 1
  where public.scan_usage.digunakan < v_limit
  returning public.scan_usage.digunakan into v_digunakan;

  if v_digunakan is null then
    select scan_usage.digunakan
      into v_digunakan
    from public.scan_usage
    where owner_id = p_owner_id and periode = v_periode;
    return query select v_digunakan, greatest(v_limit - v_digunakan, 0);
    return;
  end if;

  return query select v_digunakan, greatest(v_limit - v_digunakan, 0);
end;
$$;

revoke all on function public.consume_scan_quota(uuid) from public;
grant execute on function public.consume_scan_quota(uuid) to authenticated;

create or replace function public.refund_scan_quota(p_owner_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_periode text := to_char(now(), 'YYYY-MM');
begin
  if auth.uid() is null or auth.uid() != p_owner_id then
    raise exception 'pemilik kuota tidak valid';
  end if;

  update public.scan_usage
  set digunakan = greatest(digunakan - 1, 0)
  where owner_id = p_owner_id and periode = v_periode;

  return (select greatest(30 - digunakan, 0)
          from public.scan_usage
          where owner_id = p_owner_id and periode = v_periode);
end;
$$;

revoke all on function public.refund_scan_quota(uuid) from public;
grant execute on function public.refund_scan_quota(uuid) to authenticated;

create policy "pengguna mengunggah struk sendiri"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'receipt-scans'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "pengguna membaca struk sendiri"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'receipt-scans'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "pengguna menghapus struk sendiri"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'receipt-scans'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
