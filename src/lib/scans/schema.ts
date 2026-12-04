import { z } from "zod";
import { transactionDateSchema } from "@/lib/transactions/schema";

export const receiptResultSchema = z.object({
  toko: z.string().trim().min(1).max(100).nullable(),
  tanggal: transactionDateSchema.nullable(),
  total: z.number().int().safe().positive().nullable(),
  items: z
    .array(
      z.object({
        nama: z.string().trim().min(1).max(100),
        nominal: z.number().int().safe().positive(),
      }),
    )
    .max(100),
  yakin: z.object({
    toko: z.boolean(),
    tanggal: z.boolean(),
    total: z.boolean(),
  }),
});

export type ReceiptResult = z.infer<typeof receiptResultSchema>;
