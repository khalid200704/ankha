import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { guestDraftBatchSchema } from "@/lib/transactions/guest-draft-schema";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const startedAt = performance.now();

  if (!hasTrustedOrigin(request)) {
    metric("guest_drafts.migrated", 1, { outcome: "rejected_origin" });
    metric("guest_drafts.migration_duration_ms", performance.now() - startedAt);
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
    metric("guest_drafts.migrated", 1, { outcome: "unauthenticated" });
    metric("guest_drafts.migration_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "SESI_TIDAK_VALID" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    metric("guest_drafts.migrated", 1, { outcome: "invalid_json" });
    metric("guest_drafts.migration_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "DATA_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = guestDraftBatchSchema.safeParse(body);
  if (!parsed.success) {
    metric("guest_drafts.migrated", 1, { outcome: "invalid_input" });
    metric("guest_drafts.migration_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "DATA_TIDAK_VALID" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { error } = await supabase.from("transactions").upsert(
    parsed.data.drafts.map((draft) => ({
      guest_draft_id: draft.id,
      owner_id: user.id,
      tipe: draft.tipe,
      nominal: draft.nominal,
      tanggal: draft.tanggal,
      catatan: draft.catatan || null,
      sumber: "manual",
    })),
    {
      onConflict: "owner_id,guest_draft_id",
      ignoreDuplicates: true,
    },
  );

  metric("guest_drafts.migrated", 1, {
    outcome: error ? "database_error" : "success",
  });
  metric("guest_drafts.migration_duration_ms", performance.now() - startedAt);

  if (error) {
    return NextResponse.json(
      { error: "CATATAN_TIDAK_TERSIMPAN" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { migrated: parsed.data.drafts.length },
    { headers: { "Cache-Control": "no-store" } },
  );
}
