create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kategori_id uuid not null references public.categories(id) on delete restrict,
  batas_bulanan bigint not null check (batas_bulanan > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, kategori_id)
);

alter table public.budgets enable row level security;

create policy "pengguna melihat anggaran sendiri"
  on public.budgets for select
  using (auth.uid() = owner_id);

create policy "pengguna membuat anggaran sendiri"
  on public.budgets for insert
  with check (auth.uid() = owner_id);

create policy "pengguna mengubah anggaran sendiri"
  on public.budgets for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "pengguna menghapus anggaran sendiri"
  on public.budgets for delete
  using (auth.uid() = owner_id);

create function public.enforce_budget_category_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  category_owner uuid;
begin
  select categories.owner_id into category_owner
  from public.categories
  where categories.id = new.kategori_id;

  if not found or (category_owner is not null and category_owner <> new.owner_id) then
    raise exception 'Kategori tidak tersedia untuk pengguna ini'
      using errcode = '23503';
  end if;

  new.updated_at = now();
  return new;
end;
$$;

create trigger budgets_check_category_owner
  before insert or update of kategori_id, owner_id on public.budgets
  for each row execute function public.enforce_budget_category_owner();

create index transactions_owner_category_date_idx
  on public.transactions (owner_id, kategori_id, tanggal)
  where tipe = 'keluar';

create function public.get_dashboard_data(
  p_start_date date,
  p_end_date date,
  p_budget_start date,
  p_budget_end date
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'total_keluar',
    coalesce((
      select sum(transactions.nominal)
      from public.transactions
      where transactions.owner_id = auth.uid()
        and transactions.tipe = 'keluar'
        and transactions.tanggal >= p_start_date
        and transactions.tanggal < p_end_date
    ), 0),
    'total_masuk',
    coalesce((
      select sum(transactions.nominal)
      from public.transactions
      where transactions.owner_id = auth.uid()
        and transactions.tipe = 'masuk'
        and transactions.tanggal >= p_start_date
        and transactions.tanggal < p_end_date
    ), 0),
    'kategori_teratas',
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'kategori_id', top.kategori_id,
        'nama', top.nama,
        'nominal', top.nominal
      ) order by top.nominal desc)
      from (
        select transactions.kategori_id,
          coalesce(categories.nama, 'Lainnya') as nama,
          sum(transactions.nominal) as nominal
        from public.transactions
        left join public.categories on categories.id = transactions.kategori_id
        where transactions.owner_id = auth.uid()
          and transactions.tipe = 'keluar'
          and transactions.tanggal >= p_start_date
          and transactions.tanggal < p_end_date
        group by transactions.kategori_id, categories.nama
        order by sum(transactions.nominal) desc
        limit 5
      ) as top
    ), '[]'::jsonb),
    'transaksi_terbaru',
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', recent.id,
        'tipe', recent.tipe,
        'nominal', recent.nominal,
        'kategori_id', recent.kategori_id,
        'kategori_nama', recent.kategori_nama,
        'tanggal', recent.tanggal,
        'catatan', recent.catatan
      ) order by recent.tanggal desc, recent.created_at desc)
      from (
        select transactions.id,
          transactions.tipe,
          transactions.nominal,
          transactions.kategori_id,
          categories.nama as kategori_nama,
          transactions.tanggal,
          transactions.catatan,
          transactions.created_at
        from public.transactions
        left join public.categories on categories.id = transactions.kategori_id
        where transactions.owner_id = auth.uid()
          and transactions.tanggal >= p_start_date
          and transactions.tanggal < p_end_date
        order by transactions.tanggal desc, transactions.created_at desc
        limit 3
      ) as recent
    ), '[]'::jsonb),
    'anggaran',
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'kategori_id', budget_rows.kategori_id,
        'nama', budget_rows.nama,
        'batas_bulanan', budget_rows.batas_bulanan,
        'terpakai', budget_rows.terpakai
      ) order by budget_rows.nama)
      from (
        select budgets.kategori_id,
          categories.nama,
          budgets.batas_bulanan,
          coalesce((
            select sum(transactions.nominal)
            from public.transactions
            where transactions.owner_id = budgets.owner_id
              and transactions.kategori_id = budgets.kategori_id
              and transactions.tipe = 'keluar'
              and transactions.tanggal >= p_budget_start
              and transactions.tanggal < p_budget_end
          ), 0) as terpakai
        from public.budgets
        join public.categories on categories.id = budgets.kategori_id
        where budgets.owner_id = auth.uid()
      ) as budget_rows
    ), '[]'::jsonb),
    'anggaran_total',
    coalesce((
      select sum(budgets.batas_bulanan)
      from public.budgets
      where budgets.owner_id = auth.uid()
    ), 0),
    'anggaran_terpakai',
    coalesce((
      select sum(transactions.nominal)
      from public.transactions
      join public.budgets
        on budgets.owner_id = transactions.owner_id
        and budgets.kategori_id = transactions.kategori_id
      where transactions.owner_id = auth.uid()
        and transactions.tipe = 'keluar'
        and transactions.tanggal >= p_budget_start
        and transactions.tanggal < p_budget_end
    ), 0)
  );
$$;

revoke all on function public.get_dashboard_data(date, date, date, date)
  from public, anon;
grant execute on function public.get_dashboard_data(date, date, date, date)
  to authenticated;
