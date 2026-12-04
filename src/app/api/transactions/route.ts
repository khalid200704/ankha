import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { transactionInputSchema } from "@/lib/transactions/schema";

export async function POST(request: Request) {
  const startedAt = performance.now();

  if (!hasTrustedOrigin(request)) {
    metric("transactions.created", 1, { outcome: "rejected_origin" });
    metric("transactions.create_duration_ms", performance.now() - startedAt);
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
    metric("transactions.created", 1, { outcome: "unauthenticated" });
    metric("transactions.create_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "SESI_TIDAK_VALID" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    metric("transactions.created", 1, { outcome: "invalid_json" });
    metric("transactions.create_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "DATA_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = transactionInputSchema.safeParse(body);
  if (!parsed.success) {
    metric("transactions.created", 1, { outcome: "invalid_input" });
    metric("transactions.create_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "DATA_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { scan_id, ...transactionFields } = parsed.data;
  const { data: transaction, error } = await supabase
    .from("transactions")
    .insert({
      ...transactionFields,
      catatan: parsed.data.catatan || null,
      owner_id: user.id,
      scan_id: scan_id ?? null,
      sumber: scan_id ? "struk" : "manual",
    })
    .select("id")
    .single();

  metric("transactions.created", 1, {
    outcome: error ? "database_error" : "success",
  });
  metric("transactions.create_duration_ms", performance.now() - startedAt);

  if (error) {
    return NextResponse.json(
      { error: "TRANSAKSI_TIDAK_TERSIMPAN" },
      {
        status: error.code === "23503" ? 400 : 500,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  return NextResponse.json(
    { id: transaction.id },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
