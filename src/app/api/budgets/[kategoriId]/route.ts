import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const budgetInputSchema = z.object({
  batas_bulanan: z.number().int().positive().safe().nullable(),
});

type RouteContext = {
  params: Promise<{ kategoriId: string }>;
};

export async function PUT(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("budgets.updated", 1, {
      outcome: status >= 200 && status < 300 ? "success" : "rejected",
    });
    metric("budgets.update_duration_ms", performance.now() - startedAt);
    return NextResponse.json(body, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  };

  if (!hasTrustedOrigin(request)) {
    return respond({ error: "PERMINTAAN_TIDAK_VALID" }, 403);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return respond({ error: "SESI_TIDAK_VALID" }, 401);
  }

  const { kategoriId } = await params;
  if (!z.string().uuid().safeParse(kategoriId).success) {
    return respond({ error: "KATEGORI_TIDAK_VALID" }, 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }
  const parsed = budgetInputSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }

  const query =
    parsed.data.batas_bulanan === null
      ? supabase
          .from("budgets")
          .delete()
          .eq("owner_id", user.id)
          .eq("kategori_id", kategoriId)
      : supabase.from("budgets").upsert(
          {
            owner_id: user.id,
            kategori_id: kategoriId,
            batas_bulanan: parsed.data.batas_bulanan,
          },
          { onConflict: "owner_id,kategori_id" },
        );
  const { error } = await query;
  if (error) {
    console.error("Budget update failed", error);
    return respond(
      {
        error:
          error.code === "23503"
            ? "KATEGORI_TIDAK_VALID"
            : "ANGGARAN_GAGAL_DISIMPAN",
      },
      error.code === "23503" ? 400 : 500,
    );
  }

  return respond({ berhasil: true }, 200);
}
