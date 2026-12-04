import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { categoryInputSchema } from "@/lib/transactions/schema";

export async function POST(request: Request) {
  const startedAt = performance.now();

  if (!hasTrustedOrigin(request)) {
    metric("categories.created", 1, { outcome: "rejected_origin" });
    metric("categories.create_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "PERMINTAAN_TIDAK_VALID" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    metric("categories.created", 1, { outcome: "unauthenticated" });
    metric("categories.create_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "SESI_TIDAK_VALID" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    metric("categories.created", 1, { outcome: "invalid_json" });
    metric("categories.create_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "DATA_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = categoryInputSchema.safeParse(body);
  if (!parsed.success) {
    metric("categories.created", 1, { outcome: "invalid_input" });
    metric("categories.create_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "DATA_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({ nama: parsed.data.nama, owner_id: user.id })
    .select("id, nama")
    .single();

  metric("categories.created", 1, {
    outcome: error
      ? error.code === "23505"
        ? "duplicate"
        : "database_error"
      : "success",
  });
  metric("categories.create_duration_ms", performance.now() - startedAt);

  if (error) {
    return NextResponse.json(
      {
        error:
          error.code === "23505"
            ? "KATEGORI_SUDAH_ADA"
            : "KATEGORI_TIDAK_TERSIMPAN",
      },
      {
        status: error.code === "23505" ? 409 : 500,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  return NextResponse.json(data, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}
