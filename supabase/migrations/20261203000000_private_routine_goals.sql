create table public.goal_sharing (
  goal_id uuid primary key references public.goals(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (owner_id <> recipient_id)
);

alter table public.goal_sharing enable row level security;
create policy "pemilik melihat izin ringkasan target pribadi"
  on public.goal_sharing for select
  using (auth.uid() = owner_id);
grant select on public.goal_sharing to authenticated;
revoke insert, update, delete on public.goal_sharing from anon, authenticated;
grant all on public.goal_sharing to service_role;

create function public.share_private_goal(
  p_goal_id uuid,
  p_recipient_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
begin
  if v_owner_id is null or p_recipient_id is null
     or v_owner_id = p_recipient_id then
    raise exception 'Penerima izin tidak valid' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.goals
    where id = p_goal_id
      and creator_id = v_owner_id
      and jenis = 'pribadi'
      and aktif
  ) then
    raise exception 'Target pribadi tidak ditemukan' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.goal_members as owner_member
    join public.goal_members as recipient_member
      on recipient_member.goal_id = owner_member.goal_id
    join public.goals as shared_goal on shared_goal.id = owner_member.goal_id
    where owner_member.user_id = v_owner_id
      and owner_member.status = 'aktif'
      and recipient_member.user_id = p_recipient_id
      and recipient_member.status = 'aktif'
      and shared_goal.jenis in ('bersama', 'rutin')
      and shared_goal.aktif
  ) then
    raise exception 'Penerima bukan anggota keluarga aktif'
      using errcode = '42501';
  end if;

  insert into public.goal_sharing (goal_id, owner_id, recipient_id, aktif)
  values (p_goal_id, v_owner_id, p_recipient_id, true)
  on conflict (goal_id) do update
    set recipient_id = excluded.recipient_id,
        aktif = true,
        updated_at = now();
end;
$$;

create function public.revoke_private_goal_share(p_goal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.goal_sharing
  set aktif = false, updated_at = now()
  where goal_id = p_goal_id
    and owner_id = auth.uid();
  if not found then
    raise exception 'Izin ringkasan tidak ditemukan' using errcode = 'P0002';
  end if;
end;
$$;

create function public.get_shared_private_goal_summaries()
returns table(goal_id uuid, nama text, progres_persen integer)
language sql
stable
security definer
set search_path = ''
as $$
  select goals.id,
    goals.nama,
    least(100, greatest(0, floor(
      coalesce(sum(goal_contributions.nominal), 0)::numeric
      * 100 / goals.nominal_target
    )::integer)) as progres_persen
  from public.goal_sharing
  join public.goals on goals.id = goal_sharing.goal_id
  left join public.goal_contributions
    on goal_contributions.goal_id = goals.id
  where goal_sharing.recipient_id = auth.uid()
    and goal_sharing.aktif
    and goals.aktif
    and exists (
      select 1
      from public.goal_members as owner_member
      join public.goal_members as recipient_member
        on recipient_member.goal_id = owner_member.goal_id
      join public.goals as shared_goal
        on shared_goal.id = owner_member.goal_id
      where owner_member.user_id = goal_sharing.owner_id
        and owner_member.status = 'aktif'
        and recipient_member.user_id = goal_sharing.recipient_id
        and recipient_member.status = 'aktif'
        and shared_goal.jenis in ('bersama', 'rutin')
        and shared_goal.aktif
    )
  group by goals.id, goals.nama, goals.nominal_target;
$$;

create function public.create_current_routine_cycles()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start date := date_trunc('month', now() at time zone 'Asia/Jakarta')::date;
  v_inserted integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Akses tidak diizinkan' using errcode = '42501';
  end if;

  insert into public.goal_cycles (
    goal_id, periode_mulai, periode_selesai, nominal
  )
  select goals.id,
    v_start,
    (v_start + interval '1 month')::date,
    goals.nominal_siklus
  from public.goals
  where goals.jenis = 'rutin'
    and goals.aktif
    and goals.nominal_siklus is not null
  on conflict (goal_id, periode_mulai) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

create function public.get_routine_reminders()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (
    select (now() at time zone 'Asia/Jakarta')::date as value
  ),
  reminder_rows as (
    select goals.id as goal_id,
      goals.nama,
      goals.hari_jatuh_tempo,
      cycles.id as cycle_id,
      cycles.nominal,
      make_date(
        extract(year from cycles.periode_mulai)::integer,
        extract(month from cycles.periode_mulai)::integer,
        least(
          goals.hari_jatuh_tempo,
          extract(day from (
            date_trunc('month', cycles.periode_mulai::timestamp)
            + interval '1 month - 1 day'
          ))::integer
        )
      ) as jatuh_tempo,
      coalesce(sum(contributions.nominal), 0) as terbayar,
      coalesce((
        select jsonb_agg(jsonb_build_object(
          'user_id', members.user_id,
          'nama', coalesce(profiles.display_name, 'Anggota Ankha')
        ) order by profiles.display_name)
        from public.goal_members as members
        left join public.profiles as profiles
          on profiles.user_id = members.user_id
        where members.goal_id = goals.id
          and members.status = 'aktif'
          and not exists (
            select 1
            from public.goal_contributions as member_contributions
            where member_contributions.cycle_id = cycles.id
              and member_contributions.user_id = members.user_id
              and member_contributions.nominal > 0
          )
      ), '[]'::jsonb) as anggota_belum_setor
    from public.goals
    join public.goal_members as viewer
      on viewer.goal_id = goals.id
      and viewer.user_id = auth.uid()
      and viewer.status = 'aktif'
    join public.goal_cycles as cycles
      on cycles.goal_id = goals.id
    left join public.goal_contributions as contributions
      on contributions.cycle_id = cycles.id
    cross join today
    where goals.jenis = 'rutin'
      and goals.aktif
      and cycles.periode_mulai <= today.value
      and cycles.periode_selesai > today.value
    group by goals.id, cycles.id, today.value
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'goal_id', reminder_rows.goal_id,
    'nama', reminder_rows.nama,
    'cycle_id', reminder_rows.cycle_id,
    'nominal', reminder_rows.nominal,
    'terbayar', reminder_rows.terbayar,
    'jatuh_tempo', reminder_rows.jatuh_tempo,
    'anggota_belum_setor', reminder_rows.anggota_belum_setor
  ) order by reminder_rows.jatuh_tempo), '[]'::jsonb)
  from reminder_rows
  cross join today
  where reminder_rows.jatuh_tempo between today.value and today.value + 7;
$$;

revoke all on function public.share_private_goal(uuid, uuid) from public, anon;
revoke all on function public.revoke_private_goal_share(uuid) from public, anon;
revoke all on function public.get_shared_private_goal_summaries() from public, anon;
revoke all on function public.create_current_routine_cycles() from public, anon, authenticated;
revoke all on function public.get_routine_reminders() from public, anon;
grant execute on function public.share_private_goal(uuid, uuid) to authenticated;
grant execute on function public.revoke_private_goal_share(uuid) to authenticated;
grant execute on function public.get_shared_private_goal_summaries() to authenticated;
grant execute on function public.create_current_routine_cycles() to service_role;
grant execute on function public.get_routine_reminders() to authenticated;
