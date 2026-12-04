import { z } from "zod";

export const transactionDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const timestamp = Date.parse(`${value}T00:00:00.000Z`);
    return (
      Number.isFinite(timestamp) &&
      new Date(timestamp).toISOString().slice(0, 10) === value
    );
  })
  .refine((value) => {
    const latestAllowed = new Date();
    latestAllowed.setUTCFullYear(latestAllowed.getUTCFullYear() + 1);
    return Date.parse(`${value}T00:00:00.000Z`) <= latestAllowed.getTime();
  });

const transactionFields = {
  tipe: z.enum(["masuk", "keluar"]),
  nominal: z.number().int().safe().positive(),
  kategori_id: z.string().uuid().nullable(),
  tanggal: transactionDateSchema,
  catatan: z.string().trim().max(280),
};

export const transactionInputSchema = z
  .object({
    ...transactionFields,
    scan_id: z.string().uuid().nullable().optional(),
  })
  .strict();

export const transactionUpdateSchema = z.object(transactionFields).strict();

export const categoryInputSchema = z
  .object({
    nama: z.string().trim().min(1).max(40),
  })
  .strict();

export type TransactionInput = z.infer<typeof transactionInputSchema>;
