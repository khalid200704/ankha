alter table public.goals alter column creator_id drop not null;
alter table public.goals drop constraint goals_creator_id_fkey;
alter table public.goals
  add constraint goals_creator_id_fkey
  foreign key (creator_id) references auth.users(id) on delete set null;

alter table public.circles alter column creator_id drop not null;
alter table public.circles drop constraint circles_creator_id_fkey;
alter table public.circles
  add constraint circles_creator_id_fkey
  foreign key (creator_id) references auth.users(id) on delete set null;

alter table public.splits alter column dibuat_oleh drop not null;
alter table public.splits drop constraint splits_dibuat_oleh_fkey;
alter table public.splits
  add constraint splits_dibuat_oleh_fkey
  foreign key (dibuat_oleh) references auth.users(id) on delete set null;

alter table public.splits alter column transaction_id drop not null;
alter table public.splits drop constraint splits_transaction_id_fkey;
alter table public.splits
  add constraint splits_transaction_id_fkey
  foreign key (transaction_id) references public.transactions(id) on delete set null;
