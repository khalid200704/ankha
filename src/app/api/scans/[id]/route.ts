import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { google } from "@ai-sdk/google";
import { metric } from "@vercel/functions";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { receiptResultSchema } from "@/lib/scans/schema";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const startedAt = performance.now();
  if (!hasTrustedOrigin(request)) {
    metric("receipt_scans.processed", 1, { outcome: "rejected_origin" });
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
    metric("receipt_scans.processed", 1, { outcome: "unauthenticated" });
    return NextResponse.json(
      { error: "SESI_TIDAK_VALID" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await params;
  const { data: scan, error: scanError } = await supabase
    .from("receipt_scans")
    .select("id, owner_id, storage_path, status")
    .eq("id", id)
    .maybeSingle();
  if (scanError || !scan || scan.owner_id !== user.id) {
    metric("receipt_scans.processed", 1, { outcome: "not_found" });
    return NextResponse.json(
      { error: "PINDAI_TIDAK_DITEMUKAN" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (scan.status === "berhasil") {
    metric("receipt_scans.processed", 1, { outcome: "already_processed" });
    return NextResponse.json(
      { error: "PINDAI_SUDAH_DIPROSES" },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (scan.status !== "memuat") {
    metric("receipt_scans.processed", 1, { outcome: "already_claimed" });
    return NextResponse.json(
      { error: "PINDAI_TIDAK_DAPAT_DIPROSES" },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: claimed, error: claimError } = await admin.rpc(
    "claim_receipt_scan",
    { p_owner_id: user.id, p_scan_id: id },
  );
  if (claimError) {
    console.error("Receipt scan claim failed", claimError);
    metric("receipt_scans.processed", 1, { outcome: "claim_error" });
    return NextResponse.json(
      { error: "PINDAI_BELUM_DAPAT_DIPROSES" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!claimed?.[0]) {
    metric("receipt_scans.processed", 1, { outcome: "already_claimed" });
    return NextResponse.json(
      { error: "PINDAI_TIDAK_DAPAT_DIPROSES" },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const { data: file, error: downloadError } = await admin.storage
      .from("receipt-scans")
      .download(claimed[0].storage_path);
    if (downloadError || !file) throw new Error("GAMBAR_TIDAK_TERSEDIA");

    const mimeType =
      file.type ||
      (claimed[0].storage_path.endsWith(".png") ? "image/png" : "image/jpeg");
    const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const { output } = await generateText({
      model: google(modelName),
      abortSignal: AbortSignal.timeout(15000),
      instructions:
        "Baca struk Indonesia. Kembalikan data terstruktur. Gunakan nominal dalam rupiah sebagai bilangan bulat tanpa simbol atau desimal. Jika data tidak terbaca yakin false. Jangan menebak tanggal atau total.",
      output: Output.object({ schema: receiptResultSchema }),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "file",
              mediaType: mimeType,
              data: new Uint8Array(await file.arrayBuffer()),
            },
          ],
        },
      ],
    });

    const { data: saved, error: updateError } = await admin
      .from("receipt_scans")
      .update({
        status: "berhasil",
        toko: output.toko,
        tanggal: output.tanggal,
        total: output.total,
        hasil: output,
      })
      .eq("id", id)
      .eq("owner_id", user.id)
      .eq("status", "memproses")
      .select("id")
      .maybeSingle();
    if (updateError || !saved) throw new Error("HASIL_TIDAK_TERSIMPAN");

    metric("receipt_scans.processed", 1, { outcome: "success" });
    metric("receipt_scans.process_duration_ms", performance.now() - startedAt);
    return NextResponse.json(output, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Receipt scan processing failed", error);
    const { data: failed, error: failureError } = await admin.rpc(
      "fail_receipt_scan",
      {
        p_owner_id: user.id,
        p_scan_id: id,
        p_error_code: "PEMROSESAN_GAGAL",
      },
    );
    if (failureError) {
      console.error("Receipt scan quota refund failed", failureError);
      metric("receipt_scans.processed", 1, { outcome: "refund_error" });
    } else {
      metric("receipt_scans.processed", 1, {
        outcome: failed ? "processing_error" : "failure_already_recorded",
      });
    }
    metric("receipt_scans.process_duration_ms", performance.now() - startedAt);
    return NextResponse.json(
      { error: "PINDAI_GAGAL", retryable: true },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
