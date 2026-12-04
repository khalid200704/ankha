alter table public.transactions
  add column guest_draft_id uuid;

alter table public.transactions
  add constraint transactions_owner_guest_draft_id_key
  unique (owner_id, guest_draft_id);
