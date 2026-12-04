import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { transactionUpdateSchema } from "@/lib/transactions/schema";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();

  if (!hasTrustedOrigin(request)) {
    metric("transactions.updated", 1, { outcome: "rejected_origin" });
    metric("transactions.update_duration_ms", performance.now() - startedAt);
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
    metric("transactions.updated", 1, { outcome: "unauthenticated" });
    metric("transactions.update_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "SESI_TIDAK_VALID" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    metric("transactions.updated", 1, { outcome: "invalid_id" });
    metric("transactions.update_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "ID_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    metric("transactions.updated", 1, { outcome: "invalid_json" });
    metric("transactions.update_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "DATA_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = transactionUpdateSchema.safeParse(body);
  if (!parsed.success) {
    metric("transactions.updated", 1, { outcome: "invalid_input" });
    metric("transactions.update_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "DATA_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { data, error } = await supabase
    .from("transactions")
    .update({
      ...parsed.data,
      catatan: parsed.data.catatan || null,
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  metric("transactions.updated", 1, {
    outcome: error ? "database_error" : data ? "success" : "not_found",
  });
  metric("transactions.update_duration_ms", performance.now() - startedAt);

  if (error) {
    return NextResponse.json(
      { error: "TRANSAKSI_TIDAK_TERSIMPAN" },
      {
        status: error.code === "23503" ? 400 : 500,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: "TRANSAKSI_TIDAK_DITEMUKAN" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { id: data.id },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const startedAt = performance.now();

  if (!hasTrustedOrigin(request)) {
    metric("transactions.deleted", 1, { outcome: "rejected_origin" });
    metric("transactions.delete_duration_ms", performance.now() - startedAt);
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
    metric("transactions.deleted", 1, { outcome: "unauthenticated" });
    metric("transactions.delete_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "SESI_TIDAK_VALID" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    metric("transactions.deleted", 1, { outcome: "invalid_id" });
    metric("transactions.delete_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "ID_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  metric("transactions.deleted", 1, {
    outcome: error ? "database_error" : data ? "success" : "not_found",
  });
  metric("transactions.delete_duration_ms", performance.now() - startedAt);

  if (error) {
    return NextResponse.json(
      { error: "TRANSAKSI_TIDAK_TERHAPUS" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: "TRANSAKSI_TIDAK_DITEMUKAN" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { id: data.id },
    { headers: { "Cache-Control": "no-store" } },
  );
}
