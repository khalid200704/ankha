import { z } from "zod";

const positiveNominalSchema = z.number().int().positive().safe();

export const goalInputSchema = z
  .object({
    nama: z.string().trim().min(1).max(60),
    nominal_target: positiveNominalSchema,
    tanggal_target: z.iso.date().nullable(),
    jenis: z.enum(["bersama", "pribadi", "rutin"]),
    nominal_siklus: positiveNominalSchema.nullable(),
    hari_jatuh_tempo: z.number().int().min(1).max(31).nullable(),
  })
  .superRefine((goal, context) => {
    const isRoutine = goal.jenis === "rutin";
    if (isRoutine !== (goal.nominal_siklus !== null)) {
      context.addIssue({
        code: "custom",
        message: "Nominal siklus hanya diperlukan untuk tagihan rutin.",
        path: ["nominal_siklus"],
      });
    }
    if (isRoutine !== (goal.hari_jatuh_tempo !== null)) {
      context.addIssue({
        code: "custom",
        message: "Tanggal jatuh tempo hanya diperlukan untuk tagihan rutin.",
        path: ["hari_jatuh_tempo"],
      });
    }
  });

export const contributionInputSchema = z.object({
  nominal: positiveNominalSchema,
  catatan: z.string().trim().max(280).nullable().optional(),
  cycle_id: z.string().uuid().nullable().optional(),
});

export const withdrawalInputSchema = z.object({
  nominal: positiveNominalSchema,
  alasan: z.string().trim().min(1).max(280),
});

export const voteInputSchema = z.object({
  suara: z.enum(["setuju", "tolak"]),
});

export const goalTargetInputSchema = z.object({
  nominal_target: positiveNominalSchema,
});
