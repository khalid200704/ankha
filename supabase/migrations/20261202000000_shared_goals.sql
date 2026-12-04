create table public.goals (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(nama) between 1 and 60),
  nominal_target bigint not null check (nominal_target > 0),
  tanggal_target date,
  jenis text not null check (jenis in ('bersama', 'pribadi', 'rutin')),
  creator_id uuid not null references auth.users(id) on delete cascade,
  nominal_siklus bigint check (nominal_siklus is null or nominal_siklus > 0),
  hari_jatuh_tempo smallint check (
    hari_jatuh_tempo is null or hari_jatuh_tempo between 1 and 31
  ),
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (jenis = 'rutin' and nominal_siklus is not null and hari_jatuh_tempo is not null)
    or (jenis <> 'rutin' and nominal_siklus is null and hari_jatuh_tempo is null)
  )
);

create table public.goal_members (
  goal_id uuid not null references public.goals(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  peran text not null check (peran in ('admin', 'anggota')),
  status text not null default 'aktif' check (status in ('aktif', 'keluar')),
  joined_at timestamptz not null default now(),
  keluar_at timestamptz,
  primary key (goal_id, user_id),
  check ((status = 'aktif' and keluar_at is null) or status = 'keluar')
);

create unique index goal_members_one_admin_idx
  on public.goal_members (goal_id)
  where peran = 'admin' and status = 'aktif';
create index goal_members_user_status_idx
  on public.goal_members (user_id, status);

create table public.goal_cycles (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete restrict,
  periode_mulai date not null,
  periode_selesai date not null,
  nominal bigint not null check (nominal > 0),
  created_at timestamptz not null default now(),
  unique (goal_id, periode_mulai),
  check (periode_selesai > periode_mulai)
);

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  cycle_id uuid references public.goal_cycles(id) on delete restrict,
  nominal bigint not null check (nominal <> 0),
  catatan text check (catatan is null or char_length(catatan) <= 280),
  jenis text not null check (jenis in ('setoran', 'penarikan')),
  created_at timestamptz not null default now(),
  check (
    (jenis = 'setoran' and nominal > 0)
    or (jenis = 'penarikan' and nominal < 0)
  )
);
create index goal_contributions_goal_created_idx
  on public.goal_contributions (goal_id, created_at desc);
create index goal_contributions_cycle_idx
  on public.goal_contributions (cycle_id)
  where cycle_id is not null;

create table public.goal_withdrawals (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete restrict,
  nominal bigint not null check (nominal > 0),
  alasan text not null check (char_length(alasan) between 1 and 280),
  diminta_oleh uuid not null references auth.users(id) on delete cascade,
  status text not null default 'menunggu'
    check (status in ('menunggu', 'disetujui', 'ditolak')),
  suara_dibutuhkan integer not null check (suara_dibutuhkan > 0),
  diputuskan_at timestamptz,
  created_at timestamptz not null default now()
);
create index goal_withdrawals_goal_created_idx
  on public.goal_withdrawals (goal_id, created_at desc);

create table public.goal_votes (
  withdrawal_id uuid not null references public.goal_withdrawals(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  suara text not null check (suara in ('setuju', 'tolak')),
  created_at timestamptz not null default now(),
  primary key (withdrawal_id, user_id)
);

create table public.goal_delete_requests (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete restrict,
  diminta_oleh uuid not null references auth.users(id) on delete cascade,
  status text not null default 'menunggu'
    check (status in ('menunggu', 'disetujui', 'ditolak')),
  suara_dibutuhkan integer not null check (suara_dibutuhkan > 0),
  created_at timestamptz not null default now(),
  diputuskan_at timestamptz
);

create table public.goal_delete_votes (
  request_id uuid not null references public.goal_delete_requests(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  suara text not null check (suara in ('setuju', 'tolak')),
  created_at timestamptz not null default now(),
  primary key (request_id, user_id)
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  token_hash text not null unique,
  kedaluwarsa_at timestamptz not null,
  dipakai_at timestamptz,
  dibuat_oleh uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index invites_expiration_idx on public.invites (kedaluwarsa_at);

create table public.goal_events (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete restrict,
  actor_id uuid references auth.users(id) on delete set null,
  nama_event text not null,
  properti jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.goals enable row level security;
alter table public.goal_members enable row level security;
alter table public.goal_cycles enable row level security;
alter table public.goal_contributions enable row level security;
alter table public.goal_withdrawals enable row level security;
alter table public.goal_votes enable row level security;
alter table public.goal_delete_requests enable row level security;
alter table public.goal_delete_votes enable row level security;
alter table public.invites enable row level security;
alter table public.goal_events enable row level security;

create function public.is_goal_member(p_goal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.goal_members
    where goal_id = p_goal_id
      and user_id = auth.uid()
      and status = 'aktif'
  );
$$;

create function public.is_goal_admin(p_goal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.goal_members
    where goal_id = p_goal_id
      and user_id = auth.uid()
      and status = 'aktif'
      and peran = 'admin'
  );
$$;

create function public.can_view_goal_member_profile(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.goal_members as viewer
    join public.goal_members as subject on subject.goal_id = viewer.goal_id
    where viewer.user_id = auth.uid()
      and viewer.status = 'aktif'
      and subject.user_id = p_user_id
  );
$$;

revoke all on function public.is_goal_member(uuid) from public, anon;
revoke all on function public.is_goal_admin(uuid) from public, anon;
revoke all on function public.can_view_goal_member_profile(uuid) from public, anon;
grant execute on function public.is_goal_member(uuid) to authenticated;
grant execute on function public.is_goal_admin(uuid) to authenticated;
grant execute on function public.can_view_goal_member_profile(uuid) to authenticated;

create policy "anggota target melihat profil anggota"
  on public.profiles for select
  using (public.can_view_goal_member_profile(user_id));

create policy "anggota aktif melihat target"
  on public.goals for select
  using (public.is_goal_member(id));
create policy "anggota aktif melihat anggota target"
  on public.goal_members for select
  using (public.is_goal_member(goal_id) or user_id = auth.uid());
create policy "anggota aktif melihat siklus target"
  on public.goal_cycles for select
  using (public.is_goal_member(goal_id));
create policy "anggota aktif melihat setoran target"
  on public.goal_contributions for select
  using (public.is_goal_member(goal_id));
create policy "anggota aktif melihat penarikan target"
  on public.goal_withdrawals for select
  using (public.is_goal_member(goal_id));
create policy "anggota aktif melihat suara target"
  on public.goal_votes for select
  using (
    exists (
      select 1
      from public.goal_withdrawals
      where id = withdrawal_id
        and public.is_goal_member(goal_id)
    )
  );
create policy "anggota aktif melihat permintaan hapus target"
  on public.goal_delete_requests for select
  using (public.is_goal_member(goal_id));
create policy "anggota aktif melihat suara hapus target"
  on public.goal_delete_votes for select
  using (
    exists (
      select 1
      from public.goal_delete_requests
      where id = request_id
        and public.is_goal_member(goal_id)
    )
  );
create policy "anggota aktif melihat riwayat target"
  on public.goal_events for select
  using (public.is_goal_member(goal_id));

revoke all on public.invites from public, anon, authenticated;
grant select on public.goals, public.goal_members, public.goal_cycles,
  public.goal_contributions, public.goal_withdrawals, public.goal_votes,
  public.goal_delete_requests, public.goal_delete_votes, public.goal_events
  to authenticated;
revoke insert, update, delete on public.goals, public.goal_members,
  public.goal_cycles, public.goal_contributions, public.goal_withdrawals,
  public.goal_votes, public.goal_delete_requests, public.goal_delete_votes,
  public.goal_events from anon, authenticated;
grant all on public.goals, public.goal_members, public.goal_cycles,
  public.goal_contributions, public.goal_withdrawals, public.goal_votes,
  public.goal_delete_requests, public.goal_delete_votes, public.invites,
  public.goal_events to service_role;

create function public.create_goal(
  p_nama text,
  p_nominal_target bigint,
  p_tanggal_target date,
  p_jenis text,
  p_nominal_siklus bigint default null,
  p_hari_jatuh_tempo smallint default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal_id uuid;
  v_cycle_start date;
begin
  if v_user_id is null then
    raise exception 'Sesi tidak valid' using errcode = '28000';
  end if;
  if p_nama is null or char_length(trim(p_nama)) not between 1 and 60
     or p_nominal_target is null or p_nominal_target <= 0
     or p_jenis not in ('bersama', 'pribadi', 'rutin') then
    raise exception 'Data target tidak valid' using errcode = '22023';
  end if;
  if p_jenis = 'rutin' and (
    p_nominal_siklus is null or p_nominal_siklus <= 0
    or p_hari_jatuh_tempo is null or p_hari_jatuh_tempo not between 1 and 31
  ) then
    raise exception 'Pengaturan tagihan rutin tidak valid' using errcode = '22023';
  end if;
  if p_jenis <> 'rutin'
     and (p_nominal_siklus is not null or p_hari_jatuh_tempo is not null) then
    raise exception 'Pengaturan siklus hanya untuk tagihan rutin'
      using errcode = '22023';
  end if;

  insert into public.goals (
    nama, nominal_target, tanggal_target, jenis, creator_id,
    nominal_siklus, hari_jatuh_tempo
  )
  values (
    trim(p_nama), p_nominal_target, p_tanggal_target, p_jenis, v_user_id,
    p_nominal_siklus, p_hari_jatuh_tempo
  )
  returning id into v_goal_id;

  insert into public.goal_members (goal_id, user_id, peran)
  values (v_goal_id, v_user_id, 'admin');

  if p_jenis = 'rutin' then
    v_cycle_start := date_trunc('month', now() at time zone 'Asia/Jakarta')::date;
    insert into public.goal_cycles (goal_id, periode_mulai, periode_selesai, nominal)
    values (
      v_goal_id,
      v_cycle_start,
      (v_cycle_start + interval '1 month')::date,
      p_nominal_siklus
    );
  end if;

  insert into public.goal_events (goal_id, actor_id, nama_event, properti)
  values (
    v_goal_id,
    v_user_id,
    'target.dibuat',
    jsonb_build_object('jenis', p_jenis)
  );
  return v_goal_id;
end;
$$;

create function public.add_goal_contribution(
  p_goal_id uuid,
  p_nominal bigint,
  p_catatan text default null,
  p_cycle_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal_type text;
  v_goal_active boolean;
  v_contribution_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sesi tidak valid' using errcode = '28000';
  end if;
  if p_nominal is null or p_nominal <= 0
     or (p_catatan is not null and char_length(p_catatan) > 280) then
    raise exception 'Data setoran tidak valid' using errcode = '22023';
  end if;
  if not public.is_goal_member(p_goal_id) then
    raise exception 'Tidak memiliki akses ke target' using errcode = '42501';
  end if;

  select jenis, aktif into v_goal_type, v_goal_active
  from public.goals where id = p_goal_id;
  if not found or not v_goal_active then
    raise exception 'Target tidak tersedia' using errcode = '23503';
  end if;
  if v_goal_type = 'rutin' then
    if p_cycle_id is null or not exists (
      select 1 from public.goal_cycles
      where id = p_cycle_id
        and goal_id = p_goal_id
        and current_date >= periode_mulai
        and current_date < periode_selesai
    ) then
      raise exception 'Siklus tagihan tidak tersedia' using errcode = '23503';
    end if;
  elsif p_cycle_id is not null then
    raise exception 'Siklus hanya berlaku untuk tagihan rutin'
      using errcode = '22023';
  end if;

  insert into public.goal_contributions (
    goal_id, user_id, cycle_id, nominal, catatan, jenis
  )
  values (p_goal_id, v_user_id, p_cycle_id, p_nominal, nullif(trim(p_catatan), ''), 'setoran')
  returning id into v_contribution_id;

  insert into public.goal_events (goal_id, actor_id, nama_event)
  values (p_goal_id, v_user_id, 'setoran.ditambahkan');
  return v_contribution_id;
end;
$$;

create function public.create_goal_invite(p_goal_id uuid, p_token_hash text)
returns table(invite_id uuid, kedaluwarsa_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expiration timestamptz := now() + interval '7 days';
begin
  if auth.uid() is null or not public.is_goal_admin(p_goal_id) then
    raise exception 'Hanya admin target yang dapat mengundang'
      using errcode = '42501';
  end if;
  if p_token_hash is null or char_length(p_token_hash) <> 64
     or p_token_hash !~ '^[0-9a-f]{64}$'
     or not exists (
       select 1 from public.goals
       where id = p_goal_id and aktif and jenis in ('bersama', 'rutin')
     ) then
    raise exception 'Undangan tidak valid' using errcode = '22023';
  end if;

  return query
  insert into public.invites (goal_id, token_hash, kedaluwarsa_at, dibuat_oleh)
  values (p_goal_id, p_token_hash, v_expiration, auth.uid())
  returning id, kedaluwarsa_at;
end;
$$;

create function public.accept_goal_invite(p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_invite public.invites%rowtype;
begin
  if v_user_id is null then
    raise exception 'Sesi tidak valid' using errcode = '28000';
  end if;

  select * into v_invite
  from public.invites
  where token_hash = p_token_hash
    and dipakai_at is null
    and kedaluwarsa_at > now()
  for update;
  if not found then
    raise exception 'Undangan tidak ditemukan atau sudah kedaluwarsa'
      using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.goals
    where id = v_invite.goal_id and aktif and jenis in ('bersama', 'rutin')
  ) then
    raise exception 'Target tidak tersedia' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.goal_members
    where goal_id = v_invite.goal_id and user_id = v_user_id and status = 'aktif'
  ) then
    raise exception 'Anda sudah menjadi anggota target ini'
      using errcode = '23505';
  end if;

  update public.invites set dipakai_at = now() where id = v_invite.id;
  insert into public.goal_members (goal_id, user_id, peran, status, joined_at, keluar_at)
  values (v_invite.goal_id, v_user_id, 'anggota', 'aktif', now(), null)
  on conflict (goal_id, user_id) do update
    set peran = 'anggota', status = 'aktif', joined_at = now(), keluar_at = null;
  insert into public.goal_events (goal_id, actor_id, nama_event)
  values (v_invite.goal_id, v_user_id, 'anggota.bergabung');
  return v_invite.goal_id;
end;
$$;

create function public.request_goal_withdrawal(
  p_goal_id uuid,
  p_nominal bigint,
  p_alasan text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_goal_type text;
  v_balance bigint;
  v_member_count integer;
  v_withdrawal_id uuid;
begin
  if v_user_id is null or not public.is_goal_member(p_goal_id) then
    raise exception 'Tidak memiliki akses ke target' using errcode = '42501';
  end if;
  if p_nominal is null or p_nominal <= 0
     or p_alasan is null or char_length(trim(p_alasan)) not between 1 and 280 then
    raise exception 'Data penarikan tidak valid' using errcode = '22023';
  end if;

  select jenis into v_goal_type
  from public.goals where id = p_goal_id and aktif;
  if not found or v_goal_type <> 'bersama' then
    raise exception 'Penarikan hanya tersedia untuk target bersama'
      using errcode = '22023';
  end if;
  select coalesce(sum(nominal), 0) into v_balance
  from public.goal_contributions where goal_id = p_goal_id;
  if p_nominal > v_balance then
    raise exception 'Nominal penarikan melebihi progres target'
      using errcode = '22023';
  end if;
  select count(*) into v_member_count
  from public.goal_members where goal_id = p_goal_id and status = 'aktif';
  if v_member_count < 1 then
    raise exception 'Target tidak memiliki anggota aktif' using errcode = '23503';
  end if;

  insert into public.goal_withdrawals (
    goal_id, nominal, alasan, diminta_oleh, suara_dibutuhkan
  )
  values (
    p_goal_id, p_nominal, trim(p_alasan), v_user_id, (v_member_count / 2) + 1
  )
  returning id into v_withdrawal_id;
  insert into public.goal_events (goal_id, actor_id, nama_event)
  values (p_goal_id, v_user_id, 'penarikan.diajukan');
  return v_withdrawal_id;
end;
$$;

create function public.vote_goal_withdrawal(p_withdrawal_id uuid, p_suara text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_withdrawal public.goal_withdrawals%rowtype;
  v_yes integer;
  v_no integer;
  v_balance bigint;
begin
  if auth.uid() is null or p_suara not in ('setuju', 'tolak') then
    raise exception 'Suara tidak valid' using errcode = '22023';
  end if;

  select * into v_withdrawal
  from public.goal_withdrawals
  where id = p_withdrawal_id
  for update;
  if not found or v_withdrawal.status <> 'menunggu' then
    raise exception 'Permintaan penarikan tidak aktif' using errcode = 'P0002';
  end if;
  if not public.is_goal_member(v_withdrawal.goal_id) then
    raise exception 'Tidak memiliki akses ke target' using errcode = '42501';
  end if;

  insert into public.goal_votes (withdrawal_id, user_id, suara)
  values (p_withdrawal_id, auth.uid(), p_suara);
  select count(*) filter (where suara = 'setuju'),
         count(*) filter (where suara = 'tolak')
    into v_yes, v_no
  from public.goal_votes where withdrawal_id = p_withdrawal_id;

  if v_yes >= v_withdrawal.suara_dibutuhkan then
    perform 1
    from public.goals
    where id = v_withdrawal.goal_id and aktif
    for update;
    if not found then
      raise exception 'Target tidak tersedia' using errcode = 'P0002';
    end if;
    select coalesce(sum(nominal), 0) into v_balance
    from public.goal_contributions
    where goal_id = v_withdrawal.goal_id;
    if v_withdrawal.nominal > v_balance then
      update public.goal_withdrawals
        set status = 'ditolak', diputuskan_at = now()
        where id = p_withdrawal_id;
      insert into public.goal_events (goal_id, actor_id, nama_event)
      values (v_withdrawal.goal_id, auth.uid(), 'penarikan.ditolak_saldo_berubah');
      return 'ditolak';
    end if;
    update public.goal_withdrawals
      set status = 'disetujui', diputuskan_at = now()
      where id = p_withdrawal_id;
    insert into public.goal_contributions (
      goal_id, user_id, nominal, catatan, jenis
    )
    values (
      v_withdrawal.goal_id,
      auth.uid(),
      -v_withdrawal.nominal,
      'Penarikan disetujui',
      'penarikan'
    );
    insert into public.goal_events (goal_id, actor_id, nama_event)
    values (v_withdrawal.goal_id, auth.uid(), 'penarikan.disetujui');
    return 'disetujui';
  elsif v_no >= v_withdrawal.suara_dibutuhkan then
    update public.goal_withdrawals
      set status = 'ditolak', diputuskan_at = now()
      where id = p_withdrawal_id;
    insert into public.goal_events (goal_id, actor_id, nama_event)
    values (v_withdrawal.goal_id, auth.uid(), 'penarikan.ditolak');
    return 'ditolak';
  end if;
  return 'menunggu';
end;
$$;

create function public.request_goal_deletion(p_goal_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request_id uuid;
  v_members integer;
begin
  if auth.uid() is null or not public.is_goal_admin(p_goal_id) then
    raise exception 'Hanya admin yang dapat meminta penghapusan target'
      using errcode = '42501';
  end if;
  if not exists (select 1 from public.goals where id = p_goal_id and aktif) then
    raise exception 'Target tidak tersedia' using errcode = 'P0002';
  end if;
  perform 1 from public.goals where id = p_goal_id for update;
  if exists (
    select 1 from public.goal_delete_requests
    where goal_id = p_goal_id and status = 'menunggu'
  ) then
    raise exception 'Permintaan penghapusan masih menunggu'
      using errcode = '23505';
  end if;
  select count(*) into v_members
  from public.goal_members where goal_id = p_goal_id and status = 'aktif';

  insert into public.goal_delete_requests (goal_id, diminta_oleh, suara_dibutuhkan)
  values (p_goal_id, auth.uid(), v_members)
  returning id into v_request_id;
  return v_request_id;
end;
$$;

create function public.vote_goal_deletion(p_request_id uuid, p_suara text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.goal_delete_requests%rowtype;
  v_yes integer;
  v_no integer;
begin
  if auth.uid() is null or p_suara not in ('setuju', 'tolak') then
    raise exception 'Suara tidak valid' using errcode = '22023';
  end if;
  select * into v_request
  from public.goal_delete_requests
  where id = p_request_id
  for update;
  if not found or v_request.status <> 'menunggu' then
    raise exception 'Permintaan penghapusan tidak aktif' using errcode = 'P0002';
  end if;
  if not public.is_goal_member(v_request.goal_id) then
    raise exception 'Tidak memiliki akses ke target' using errcode = '42501';
  end if;

  insert into public.goal_delete_votes (request_id, user_id, suara)
  values (p_request_id, auth.uid(), p_suara);
  select count(*) filter (where suara = 'setuju'),
         count(*) filter (where suara = 'tolak')
    into v_yes, v_no
  from public.goal_delete_votes where request_id = p_request_id;

  if v_yes = v_request.suara_dibutuhkan then
    update public.goal_delete_requests
      set status = 'disetujui', diputuskan_at = now()
      where id = p_request_id;
    update public.goals set aktif = false, updated_at = now()
      where id = v_request.goal_id;
    insert into public.goal_events (goal_id, actor_id, nama_event)
    values (v_request.goal_id, auth.uid(), 'target.dihapus');
    return 'disetujui';
  elsif v_no > 0 then
    update public.goal_delete_requests
      set status = 'ditolak', diputuskan_at = now()
      where id = p_request_id;
    return 'ditolak';
  end if;
  return 'menunggu';
end;
$$;

create function public.update_goal_target(p_goal_id uuid, p_nominal_target bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_target bigint;
begin
  if auth.uid() is null or not public.is_goal_admin(p_goal_id) then
    raise exception 'Hanya admin yang dapat mengubah target'
      using errcode = '42501';
  end if;
  if p_nominal_target is null or p_nominal_target <= 0 then
    raise exception 'Nominal target tidak valid' using errcode = '22023';
  end if;
  select nominal_target into v_old_target
  from public.goals
  where id = p_goal_id and aktif
  for update;
  if not found then
    raise exception 'Target tidak tersedia' using errcode = 'P0002';
  end if;
  update public.goals
  set nominal_target = p_nominal_target, updated_at = now()
  where id = p_goal_id;
  insert into public.goal_events (goal_id, actor_id, nama_event, properti)
  values (
    p_goal_id,
    auth.uid(),
    'target.nominal_diubah',
    jsonb_build_object(
      'nominal_target_lama', v_old_target,
      'nominal_target_baru', p_nominal_target
    )
  );
end;
$$;

create function public.leave_or_remove_goal_member(
  p_goal_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_active_count integer;
begin
  if v_actor is null then
    raise exception 'Sesi tidak valid' using errcode = '28000';
  end if;
  select peran into v_role
  from public.goal_members
  where goal_id = p_goal_id and user_id = p_user_id and status = 'aktif';
  if not found then
    raise exception 'Anggota tidak ditemukan' using errcode = 'P0002';
  end if;
  if v_actor <> p_user_id and not public.is_goal_admin(p_goal_id) then
    raise exception 'Hanya admin yang dapat mengeluarkan anggota'
      using errcode = '42501';
  end if;
  if v_actor = p_user_id and v_role = 'admin' then
    select count(*) into v_active_count
    from public.goal_members
    where goal_id = p_goal_id and status = 'aktif';
    if v_active_count > 1 then
      raise exception 'Admin perlu menunjuk admin baru sebelum keluar'
        using errcode = '22023';
    end if;
    update public.goals set aktif = false, updated_at = now()
      where id = p_goal_id;
  end if;

  update public.goal_members
  set status = 'keluar', keluar_at = now()
  where goal_id = p_goal_id and user_id = p_user_id;
  insert into public.goal_events (goal_id, actor_id, nama_event)
  values (
    p_goal_id,
    v_actor,
    case when v_actor = p_user_id then 'anggota.keluar' else 'anggota.dikeluarkan' end
  );
end;
$$;

create function public.prevent_goal_contribution_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and old.user_id is not null
     and new.user_id is null
     and auth.role() = 'service_role'
     and (to_jsonb(new) - 'user_id') = (to_jsonb(old) - 'user_id') then
    return new;
  end if;
  raise exception 'Riwayat setoran tidak dapat diubah atau dihapus'
    using errcode = '42501';
end;
$$;

create trigger goal_contributions_append_only
  before update or delete on public.goal_contributions
  for each row execute function public.prevent_goal_contribution_mutation();

revoke all on function public.create_goal(text, bigint, date, text, bigint, smallint)
  from public, anon;
revoke all on function public.add_goal_contribution(uuid, bigint, text, uuid)
  from public, anon;
revoke all on function public.create_goal_invite(uuid, text)
  from public, anon;
revoke all on function public.accept_goal_invite(text)
  from public, anon;
revoke all on function public.request_goal_withdrawal(uuid, bigint, text)
  from public, anon;
revoke all on function public.vote_goal_withdrawal(uuid, text)
  from public, anon;
revoke all on function public.request_goal_deletion(uuid)
  from public, anon;
revoke all on function public.vote_goal_deletion(uuid, text)
  from public, anon;
revoke all on function public.update_goal_target(uuid, bigint)
  from public, anon;
revoke all on function public.leave_or_remove_goal_member(uuid, uuid)
  from public, anon;

grant execute on function public.create_goal(text, bigint, date, text, bigint, smallint)
  to authenticated;
grant execute on function public.add_goal_contribution(uuid, bigint, text, uuid)
  to authenticated;
grant execute on function public.create_goal_invite(uuid, text)
  to authenticated;
grant execute on function public.accept_goal_invite(text)
  to authenticated;
grant execute on function public.request_goal_withdrawal(uuid, bigint, text)
  to authenticated;
grant execute on function public.vote_goal_withdrawal(uuid, text)
  to authenticated;
grant execute on function public.request_goal_deletion(uuid)
  to authenticated;
grant execute on function public.vote_goal_deletion(uuid, text)
  to authenticated;
grant execute on function public.update_goal_target(uuid, bigint)
  to authenticated;
grant execute on function public.leave_or_remove_goal_member(uuid, uuid)
  to authenticated;
