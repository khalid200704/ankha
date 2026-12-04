update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png']
where id = 'receipt-scans';

alter table public.receipt_scans
  add column quota_period text;

update public.receipt_scans
set quota_period = to_char(created_at at time zone 'UTC', 'YYYY-MM')
where quota_period is null;

alter table public.receipt_scans
  alter column quota_period set not null,
  add constraint receipt_scans_quota_period_check
    check (quota_period ~ '^\d{4}-\d{2}$'),
  drop constraint receipt_scans_status_check,
  add constraint receipt_scans_status_check
    check (status in ('memuat', 'memproses', 'berhasil', 'gagal'));

create table public.scan_quota_settings (
  id boolean primary key default true check (id),
  monthly_limit integer not null check (monthly_limit > 0)
);

insert into public.scan_quota_settings (id, monthly_limit)
values (true, 30);

alter table public.scan_quota_settings enable row level security;
revoke all on table public.scan_quota_settings from public, anon, authenticated;
grant all on table public.scan_quota_settings to service_role;

drop function public.consume_scan_quota(uuid);
drop function public.refund_scan_quota(uuid);

create function public.get_scan_quota(p_owner_id uuid)
returns table(digunakan integer, tersisa integer, batas integer, periode text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_periode text := to_char(now() at time zone 'UTC', 'YYYY-MM');
  v_limit integer;
  v_used integer;
begin
  if auth.uid() is distinct from p_owner_id then
    raise exception 'pemilik kuota tidak valid';
  end if;

  select monthly_limit into v_limit
  from public.scan_quota_settings
  where id = true;

  select coalesce(quota.digunakan, 0) into v_used
  from (select 1) as singleton
  left join public.scan_usage as quota
    on quota.owner_id = p_owner_id and quota.periode = v_periode;

  return query
  select v_used, greatest(v_limit - v_used, 0), v_limit, v_periode;
end;
$$;

revoke all on function public.get_scan_quota(uuid) from public, anon;
grant execute on function public.get_scan_quota(uuid) to authenticated;

create function public.register_receipt_scan(
  p_owner_id uuid,
  p_scan_id uuid,
  p_storage_path text
)
returns table(allowed boolean, digunakan integer, tersisa integer, batas integer, periode text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_periode text := to_char(now() at time zone 'UTC', 'YYYY-MM');
  v_limit integer;
  v_used integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'akses tidak diizinkan';
  end if;
  if p_storage_path not in (
    p_owner_id::text || '/' || p_scan_id::text || '.jpg',
    p_owner_id::text || '/' || p_scan_id::text || '.png'
  ) then
    raise exception 'jalur penyimpanan tidak valid';
  end if;

  select monthly_limit into v_limit
  from public.scan_quota_settings
  where id = true;

  insert into public.scan_usage(owner_id, periode, digunakan)
  values (p_owner_id, v_periode, 1)
  on conflict (owner_id, periode)
  do update set digunakan = public.scan_usage.digunakan + 1
  where public.scan_usage.digunakan < v_limit
  returning public.scan_usage.digunakan into v_used;

  if v_used is null then
    select quota.digunakan into v_used
    from public.scan_usage as quota
    where quota.owner_id = p_owner_id and quota.periode = v_periode;

    return query
    select false, v_used, greatest(v_limit - v_used, 0), v_limit, v_periode;
    return;
  end if;

  insert into public.receipt_scans (
    id, owner_id, storage_path, status, quota_period
  )
  values (p_scan_id, p_owner_id, p_storage_path, 'memuat', v_periode);

  return query
  select true, v_used, greatest(v_limit - v_used, 0), v_limit, v_periode;
end;
$$;

create function public.claim_receipt_scan(p_owner_id uuid, p_scan_id uuid)
returns table(id uuid, storage_path text, quota_period text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'akses tidak diizinkan';
  end if;

  return query
  update public.receipt_scans as scans
  set status = 'memproses', updated_at = now()
  where scans.id = p_scan_id
    and scans.owner_id = p_owner_id
    and scans.status = 'memuat'
  returning scans.id, scans.storage_path, scans.quota_period;
end;
$$;

create function public.fail_receipt_scan(
  p_owner_id uuid,
  p_scan_id uuid,
  p_error_code text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_periode text;
  v_updated integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'akses tidak diizinkan';
  end if;

  update public.receipt_scans as scans
  set status = 'gagal',
      error_code = p_error_code,
      updated_at = now()
  where scans.id = p_scan_id
    and scans.owner_id = p_owner_id
    and scans.status in ('memuat', 'memproses')
  returning scans.quota_period into v_periode;

  if not found then
    return false;
  end if;

  update public.scan_usage
  set digunakan = digunakan - 1
  where owner_id = p_owner_id
    and periode = v_periode
    and digunakan > 0;

  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'penggunaan kuota pindai tidak ditemukan';
  end if;

  return true;
end;
$$;

revoke all on function public.register_receipt_scan(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.claim_receipt_scan(uuid, uuid) from public, anon, authenticated;
revoke all on function public.fail_receipt_scan(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.register_receipt_scan(uuid, uuid, text) to service_role;
grant execute on function public.claim_receipt_scan(uuid, uuid) to service_role;
grant execute on function public.fail_receipt_scan(uuid, uuid, text) to service_role;

drop policy "pengguna mengelola pindai sendiri" on public.receipt_scans;
create policy "pengguna melihat pindai sendiri"
  on public.receipt_scans for select
  using (auth.uid() = owner_id);

drop policy "pengguna mengunggah struk sendiri" on storage.objects;

alter table public.receipt_scans
  add constraint receipt_scans_id_owner_key unique (id, owner_id);

update public.transactions as transactions
set scan_id = null
where transactions.scan_id is not null
  and not exists (
    select 1
    from public.receipt_scans as scans
    where scans.id = transactions.scan_id
      and scans.owner_id = transactions.owner_id
  );

alter table public.transactions
  drop constraint if exists transactions_scan_id_fkey,
  add constraint transactions_scan_owner_fkey
  foreign key (scan_id, owner_id)
  references public.receipt_scans(id, owner_id)
  on delete set null (scan_id)
  not valid;

alter table public.transactions
  validate constraint transactions_scan_owner_fkey;

create function public.enforce_transaction_scan_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  scan_status text;
  scan_expiration timestamptz;
begin
  if new.scan_id is null then
    return new;
  end if;

  select scans.status, scans.expires_at
    into scan_status, scan_expiration
  from public.receipt_scans as scans
  where scans.id = new.scan_id and scans.owner_id = new.owner_id;

  if not found or scan_status <> 'berhasil' or scan_expiration <= now() then
    raise exception 'Pindai struk tidak tersedia untuk transaksi ini'
      using errcode = '23503';
  end if;

  return new;
end;
$$;

create trigger transactions_check_scan_owner
  before insert or update of scan_id, owner_id on public.transactions
  for each row execute function public.enforce_transaction_scan_owner();

create table public.receipt_scan_corrections (
  transaction_id uuid primary key references public.transactions(id) on delete cascade,
  scan_id uuid not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  changed_fields smallint not null check (changed_fields between 1 and 2),
  updated_at timestamptz not null default now()
);

alter table public.receipt_scan_corrections enable row level security;
revoke all on table public.receipt_scan_corrections from public, anon, authenticated;
grant all on table public.receipt_scan_corrections to service_role;

create function public.record_receipt_scan_correction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  scanned_total bigint;
  scanned_date date;
  corrected_fields smallint := 0;
begin
  if new.scan_id is null then
    return new;
  end if;

  select scans.total, scans.tanggal
    into scanned_total, scanned_date
  from public.receipt_scans as scans
  where scans.id = new.scan_id and scans.owner_id = new.owner_id;

  if scanned_total is not null and scanned_total is distinct from new.nominal then
    corrected_fields := corrected_fields + 1;
  end if;
  if scanned_date is not null and scanned_date is distinct from new.tanggal then
    corrected_fields := corrected_fields + 1;
  end if;

  if corrected_fields > 0 then
    insert into public.receipt_scan_corrections (
      transaction_id, scan_id, owner_id, changed_fields
    )
    values (new.id, new.scan_id, new.owner_id, corrected_fields)
    on conflict (transaction_id) do update
      set scan_id = excluded.scan_id,
          owner_id = excluded.owner_id,
          changed_fields = excluded.changed_fields,
          updated_at = now();
  else
    delete from public.receipt_scan_corrections
    where transaction_id = new.id;
  end if;

  return new;
end;
$$;

create trigger transactions_record_receipt_scan_correction
  after insert or update of nominal, tanggal on public.transactions
  for each row execute function public.record_receipt_scan_correction();

create index receipt_scans_expiration_idx
  on public.receipt_scans (expires_at);
