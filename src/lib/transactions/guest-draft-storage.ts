import { guestDraftStoreSchema, type GuestDraft } from "./guest-draft-schema";

export const GUEST_DRAFT_STORAGE_KEY = "ankha.guest-transactions.v1";

export function readGuestDrafts(): GuestDraft[] {
  const storedValue = window.localStorage.getItem(GUEST_DRAFT_STORAGE_KEY);
  if (!storedValue) {
    return [];
  }

  let value: unknown;
  try {
    value = JSON.parse(storedValue);
  } catch {
    throw new Error(
      "Data catatan sementara tidak terbaca. Data lokal tidak diubah.",
    );
  }

  const parsed = guestDraftStoreSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(
      "Format catatan sementara tidak valid. Data lokal tidak diubah.",
    );
  }

  return parsed.data.drafts;
}

export function writeGuestDrafts(drafts: GuestDraft[]): void {
  window.localStorage.setItem(
    GUEST_DRAFT_STORAGE_KEY,
    JSON.stringify({ version: 1, drafts }),
  );
}

export function removeMigratedGuestDrafts(ids: string[]): void {
  const currentDrafts = readGuestDrafts();
  const migratedIds = new Set(ids);
  writeGuestDrafts(currentDrafts.filter((draft) => !migratedIds.has(draft.id)));
}
