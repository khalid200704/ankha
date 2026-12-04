import { z } from "zod";

export const circleInputSchema = z
  .object({
    nama: z.string().trim().min(1).max(60),
  })
  .strict();

export const splitInputSchema = z
  .object({
    circle_id: z.string().uuid(),
    transaction_id: z.string().uuid(),
    judul: z.string().trim().min(1).max(100),
    shares: z
      .array(
        z
          .object({
            user_id: z.string().uuid(),
            nominal: z.number().int().safe().positive(),
          })
          .strict(),
      )
      .min(1)
      .max(30),
  })
  .strict();

export const settlementInputSchema = z
  .object({
    lunas: z.boolean(),
  })
  .strict();
