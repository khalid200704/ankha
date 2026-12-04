create unique index categories_default_name_unique
  on public.categories (lower(nama))
  where owner_id is null;

create unique index categories_owner_name_unique
  on public.categories (owner_id, lower(nama))
  where owner_id is not null;

insert into public.categories (owner_id, nama)
select null, default_category.nama
from (values
  ('Belanja rumah'),
  ('Makan'),
  ('Transportasi'),
  ('Tagihan'),
  ('Kesehatan'),
  ('Pendidikan'),
  ('Hiburan'),
  ('Lainnya')
) as default_category(nama)
where not exists (
  select 1
  from public.categories existing
  where existing.owner_id is null
    and lower(existing.nama) = lower(default_category.nama)
);

create index transactions_owner_date_idx
  on public.transactions (owner_id, tanggal desc, created_at desc);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  nama_event text not null,
  transaction_id uuid not null,
  properti jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.events enable row level security;

create policy "pengguna melihat riwayat transaksinya"
  on public.events for select
  using (auth.uid() = owner_id);

create function public.set_transaction_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_transaction_updated_at();

create function public.enforce_transaction_category_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  category_owner uuid;
begin
  if new.kategori_id is null then
    return new;
  end if;

  select c.owner_id into category_owner
  from public.categories as c
  where c.id = new.kategori_id;

  if not found or (category_owner is not null and category_owner <> new.owner_id) then
    raise exception 'Kategori tidak tersedia untuk pengguna ini'
      using errcode = '23503';
  end if;

  return new;
end;
$$;

create trigger transactions_check_category_owner
  before insert or update of kategori_id, owner_id on public.transactions
  for each row execute function public.enforce_transaction_category_owner();

create function public.record_transaction_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_name text;
  event_owner uuid;
  event_transaction_id uuid;
  changed_fields text[];
begin
  if tg_op = 'INSERT' then
    event_name := 'transaksi.dibuat';
    event_owner := new.owner_id;
    event_transaction_id := new.id;
    changed_fields := array['created'];
  elsif tg_op = 'UPDATE' then
    event_name := 'transaksi.diubah';
    event_owner := old.owner_id;
    event_transaction_id := old.id;
    select coalesce(array_agg(field.key order by field.key), array[]::text[])
      into changed_fields
    from jsonb_each(to_jsonb(new)) as field
    where field.key not in ('updated_at')
      and field.value is distinct from to_jsonb(old) -> field.key;
  else
    event_name := 'transaksi.dihapus';
    event_owner := old.owner_id;
    event_transaction_id := old.id;
    changed_fields := array['deleted'];
  end if;

  insert into public.events (owner_id, nama_event, transaction_id, properti)
  values (
    event_owner,
    event_name,
    event_transaction_id,
    jsonb_build_object('changed_fields', to_jsonb(changed_fields))
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger transactions_record_event
  after insert or update or delete on public.transactions
  for each row execute function public.record_transaction_event();
