import { z } from "zod";

const nominalSchema = z.number().int().nonnegative().safe();

export const dashboardPeriodSchema = z.enum([
  "bulan-ini",
  "bulan-lalu",
  "tiga-bulan-terakhir",
]);

export const dashboardDataSchema = z.object({
  total_keluar: nominalSchema,
  total_masuk: nominalSchema,
  kategori_teratas: z.array(
    z.object({
      kategori_id: z.string().uuid().nullable(),
      nama: z.string(),
      nominal: nominalSchema,
    }),
  ),
  transaksi_terbaru: z.array(
    z.object({
      id: z.string().uuid(),
      tipe: z.enum(["masuk", "keluar"]),
      nominal: nominalSchema,
      kategori_id: z.string().uuid().nullable(),
      kategori_nama: z.string().nullable(),
      tanggal: z.string(),
      catatan: z.string().nullable(),
    }),
  ),
  anggaran: z.array(
    z.object({
      kategori_id: z.string().uuid(),
      nama: z.string(),
      batas_bulanan: nominalSchema,
      terpakai: nominalSchema,
    }),
  ),
  anggaran_total: nominalSchema,
  anggaran_terpakai: nominalSchema,
  pengingat_rutin: z.array(
    z.object({
      goal_id: z.string().uuid(),
      nama: z.string(),
      cycle_id: z.string().uuid(),
      nominal: nominalSchema,
      terbayar: nominalSchema,
      jatuh_tempo: z.string().date(),
      anggota_belum_setor: z.array(
        z.object({
          user_id: z.string().uuid(),
          nama: z.string(),
        }),
      ),
    }),
  ),
});

export type DashboardPeriod = z.infer<typeof dashboardPeriodSchema>;
export type DashboardData = z.infer<typeof dashboardDataSchema>;
