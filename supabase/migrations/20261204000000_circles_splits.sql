create table public.circles (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(nama) between 1 and 60),
  creator_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  peran text not null check (peran in ('admin', 'anggota')),
  status text not null default 'aktif' check (status in ('aktif', 'keluar')),
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_status_idx
  on public.circle_members (user_id, status);

create table public.circle_invites (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  token_hash text not null unique,
  dibuat_oleh uuid not null references auth.users(id) on delete cascade,
  kedaluwarsa_at timestamptz not null,
  dipakai_at timestamptz,
  created_at timestamptz not null default now()
);
create index circle_invites_expiration_idx
  on public.circle_invites (kedaluwarsa_at);

create table public.splits (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete restrict,
  transaction_id uuid not null unique references public.transactions(id) on delete restrict,
  dibuat_oleh uuid not null references auth.users(id) on delete restrict,
  judul text not null check (char_length(judul) between 1 and 100),
  total bigint not null check (total > 0),
  created_at timestamptz not null default now()
);

create table public.split_shares (
  id uuid primary key default gen_random_uuid(),
  split_id uuid not null references public.splits(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  nominal bigint not null check (nominal > 0),
  lunas_at timestamptz,
  created_at timestamptz not null default now(),
  unique (split_id, user_id)
);
create index split_shares_split_idx on public.split_shares (split_id);
create unique index transactions_split_id_unique_idx
  on public.transactions (split_id)
  where split_id is not null;

alter table public.invites alter column goal_id drop not null;
alter table public.invites
  add column circle_id uuid references public.circles(id) on delete cascade;
alter table public.invites
  add constraint invites_exactly_one_target
  check (num_nonnulls(goal_id, circle_id) = 1);

alter table public.transactions
  add constraint transactions_split_id_fkey
  foreign key (split_id) references public.splits(id) on delete restrict;

alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_invites enable row level security;
alter table public.splits enable row level security;
alter table public.split_shares enable row level security;

create function public.is_circle_member(p_circle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.circle_members
    where circle_id = p_circle_id
      and user_id = auth.uid()
      and status = 'aktif'
  );
$$;

create function public.create_circle(p_nama text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sesi tidak valid' using errcode = '28000';
  end if;
  if p_nama is null or char_length(trim(p_nama)) not between 1 and 60 then
    raise exception 'Nama sirkel tidak valid' using errcode = '22023';
  end if;

  insert into public.circles (nama, creator_id)
  values (trim(p_nama), auth.uid())
  returning id into v_circle_id;
  insert into public.circle_members (circle_id, user_id, peran)
  values (v_circle_id, auth.uid(), 'admin');
  return v_circle_id;
end;
$$;

create function public.create_circle_invite(
  p_circle_id uuid,
  p_token_hash text
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expires_at timestamptz := now() + interval '7 days';
begin
  if not public.is_circle_member(p_circle_id)
     or not exists (
       select 1 from public.circle_members
       where circle_id = p_circle_id
         and user_id = auth.uid()
         and peran = 'admin'
         and status = 'aktif'
     ) then
    raise exception 'Hanya admin sirkel yang dapat mengundang'
      using errcode = '42501';
  end if;
  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Token undangan tidak valid' using errcode = '22023';
  end if;
  insert into public.circle_invites (
    circle_id, token_hash, dibuat_oleh, kedaluwarsa_at
  )
  values (p_circle_id, p_token_hash, auth.uid(), v_expires_at);
  return v_expires_at;
end;
$$;

create function public.accept_invite(p_token_hash text)
returns table(invite_type text, target_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_goal_invite public.invites%rowtype;
  v_circle_invite public.circle_invites%rowtype;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Sesi tidak valid' using errcode = '28000';
  end if;
  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Undangan tidak valid' using errcode = '22023';
  end if;

  select * into v_goal_invite
  from public.invites
  where token_hash = p_token_hash
    and goal_id is not null
    and dipakai_at is null
    and kedaluwarsa_at > now()
  for update;
  if found then
    if exists (
      select 1 from public.goal_members
      where goal_id = v_goal_invite.goal_id
        and user_id = v_user_id
        and status = 'aktif'
    ) then
      raise exception 'Anda sudah menjadi anggota target ini'
        using errcode = '23505';
    end if;
    update public.invites set dipakai_at = now()
      where id = v_goal_invite.id;
    insert into public.goal_members (
      goal_id, user_id, peran, status, joined_at, keluar_at
    )
    values (v_goal_invite.goal_id, v_user_id, 'anggota', 'aktif', now(), null)
    on conflict (goal_id, user_id) do update
      set peran = 'anggota', status = 'aktif', joined_at = now(), keluar_at = null;
    insert into public.goal_events (goal_id, actor_id, nama_event)
    values (v_goal_invite.goal_id, v_user_id, 'anggota.bergabung');
    return query select 'goal'::text, v_goal_invite.goal_id;
    return;
  end if;

  select * into v_circle_invite
  from public.circle_invites
  where token_hash = p_token_hash
    and dipakai_at is null
    and kedaluwarsa_at > now()
  for update;
  if not found then
    raise exception 'Undangan tidak ditemukan atau kedaluwarsa'
      using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.circle_members
    where circle_id = v_circle_invite.circle_id
      and user_id = v_user_id
      and status = 'aktif'
  ) then
    raise exception 'Anda sudah menjadi anggota sirkel'
      using errcode = '23505';
  end if;
  update public.circle_invites set dipakai_at = now()
    where id = v_circle_invite.id;
  insert into public.circle_members (circle_id, user_id, peran, status)
  values (v_circle_invite.circle_id, v_user_id, 'anggota', 'aktif')
  on conflict (circle_id, user_id) do update
    set status = 'aktif', joined_at = now();
  return query select 'circle'::text, v_circle_invite.circle_id;
end;
$$;

create function public.create_split(
  p_circle_id uuid,
  p_transaction_id uuid,
  p_judul text,
  p_shares jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total bigint;
  v_split_id uuid;
  v_share_count integer;
  v_unique_user_count integer;
  v_valid_member_count integer;
  v_share_total numeric;
begin
  if auth.uid() is null or not public.is_circle_member(p_circle_id) then
    raise exception 'Tidak memiliki akses ke sirkel' using errcode = '42501';
  end if;
  if p_judul is null or char_length(trim(p_judul)) not between 1 and 100
     or p_shares is null
     or jsonb_typeof(p_shares) <> 'array'
     or jsonb_array_length(p_shares) not between 1 and 30 then
    raise exception 'Data split tidak valid' using errcode = '22023';
  end if;

  select nominal into v_total
  from public.transactions
  where id = p_transaction_id
    and owner_id = auth.uid()
    and tipe = 'keluar'
    and split_id is null
  for update;
  if not found then
    raise exception 'Transaksi pengeluaran tidak tersedia'
      using errcode = 'P0002';
  end if;

  select count(*), count(distinct shares.user_id), coalesce(sum(shares.nominal), 0)
    into v_share_count, v_unique_user_count, v_share_total
  from jsonb_to_recordset(p_shares) as shares(user_id uuid, nominal bigint)
  where shares.user_id is not null and shares.nominal > 0;
  if v_share_count <> jsonb_array_length(p_shares)
     or v_share_count <> v_unique_user_count
     or v_share_total <> v_total then
    raise exception 'Jumlah pembagian harus sama dengan total transaksi'
      using errcode = '22023';
  end if;
  select count(*) into v_valid_member_count
  from jsonb_to_recordset(p_shares) as shares(user_id uuid, nominal bigint)
  join public.circle_members as members
    on members.circle_id = p_circle_id
    and members.user_id = shares.user_id
    and members.status = 'aktif';
  if v_valid_member_count <> v_share_count then
    raise exception 'Peserta harus anggota aktif sirkel'
      using errcode = '22023';
  end if;

  insert into public.splits (
    circle_id, transaction_id, dibuat_oleh, judul, total
  )
  values (p_circle_id, p_transaction_id, auth.uid(), trim(p_judul), v_total)
  returning id into v_split_id;
  insert into public.split_shares (split_id, user_id, nominal)
  select v_split_id, shares.user_id, shares.nominal
  from jsonb_to_recordset(p_shares) as shares(user_id uuid, nominal bigint);
  update public.transactions
  set split_id = v_split_id, sumber = 'split'
  where id = p_transaction_id;
  return v_split_id;
end;
$$;

create function public.set_split_settlement(
  p_split_id uuid,
  p_lunas boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_lunas is null then
    raise exception 'Status pelunasan tidak valid' using errcode = '22023';
  end if;
  update public.split_shares
  set lunas_at = case when p_lunas then now() else null end
  where split_id = p_split_id
    and user_id = auth.uid()
    and public.is_circle_member((
      select splits.circle_id from public.splits where splits.id = p_split_id
    ));
  if not found then
    raise exception 'Bagian tagihan tidak ditemukan' using errcode = 'P0002';
  end if;
end;
$$;

create function public.prevent_split_transaction_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() = 'service_role' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if old.split_id is not null and (
    tg_op = 'DELETE'
    or new.nominal is distinct from old.nominal
    or new.tipe is distinct from old.tipe
    or new.split_id is distinct from old.split_id
  ) then
    raise exception 'Transaksi yang sudah dibagi tidak dapat diubah'
      using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger transactions_prevent_split_mutation
  before update or delete on public.transactions
  for each row execute function public.prevent_split_transaction_mutation();

create policy "anggota sirkel melihat sirkel"
  on public.circles for select
  using (public.is_circle_member(id));
create policy "anggota sirkel melihat anggota"
  on public.circle_members for select
  using (public.is_circle_member(circle_id) or user_id = auth.uid());
create policy "anggota sirkel melihat split"
  on public.splits for select
  using (public.is_circle_member(circle_id));
create policy "anggota sirkel melihat bagian split"
  on public.split_shares for select
  using (
    exists (
      select 1 from public.splits
      where splits.id = split_id
        and public.is_circle_member(splits.circle_id)
    )
  );

grant select on public.circles, public.circle_members,
  public.splits, public.split_shares to authenticated;
revoke insert, update, delete on public.circles, public.circle_members,
  public.circle_invites, public.splits, public.split_shares
  from anon, authenticated;
grant all on public.circles, public.circle_members, public.circle_invites,
  public.splits, public.split_shares to service_role;

revoke all on function public.is_circle_member(uuid) from public, anon;
revoke all on function public.create_circle(text) from public, anon;
revoke all on function public.create_circle_invite(uuid, text) from public, anon;
revoke all on function public.accept_invite(text) from public, anon;
revoke all on function public.create_split(uuid, uuid, text, jsonb) from public, anon;
revoke all on function public.set_split_settlement(uuid, boolean) from public, anon;
grant execute on function public.is_circle_member(uuid) to authenticated;
grant execute on function public.create_circle(text) to authenticated;
grant execute on function public.create_circle_invite(uuid, text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.create_split(uuid, uuid, text, jsonb) to authenticated;
grant execute on function public.set_split_settlement(uuid, boolean) to authenticated;
