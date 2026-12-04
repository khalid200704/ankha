import { z } from "zod";
import { transactionDateSchema } from "./schema";

export const guestDraftSchema = z
  .object({
    id: z.string().uuid(),
    tipe: z.enum(["masuk", "keluar"]),
    nominal: z.number().int().safe().positive(),
    tanggal: transactionDateSchema,
    catatan: z.string().max(280),
  })
  .strict();

export const guestDraftStoreSchema = z
  .object({
    version: z.literal(1),
    drafts: z.array(guestDraftSchema).max(100),
  })
  .strict();

export const guestDraftBatchSchema = z
  .object({
    drafts: z.array(guestDraftSchema).min(1).max(100),
  })
  .strict()
  .superRefine(({ drafts }, context) => {
    const ids = drafts.map(({ id }) => id);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: "custom",
        message: "ID catatan harus unik.",
      });
    }
  });

export type GuestDraft = z.infer<typeof guestDraftSchema>;
