import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { hasTrustedOrigin } from "@/lib/server/origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const MAX_FILE_SIZE = 8 * 1024 * 1024;

function isAllowedImage(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (type === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  return false;
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  const respond = (body: object, status: number) => {
    metric("receipt_scans.upload_duration_ms", performance.now() - startedAt);
    return NextResponse.json(body, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  };

  if (!hasTrustedOrigin(request)) {
    metric("receipt_scans.started", 1, { outcome: "rejected_origin" });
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
    return NextResponse.json(
      { error: "SESI_TIDAK_VALID" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    metric("receipt_scans.started", 1, { outcome: "invalid_form" });
    return respond({ error: "DATA_TIDAK_VALID" }, 400);
  }

  const file = form.get("gambar");
  if (!(file instanceof File)) {
    metric("receipt_scans.started", 1, { outcome: "missing_image" });
    return respond({ error: "GAMBAR_DIBUTUHKAN" }, 400);
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
    metric("receipt_scans.started", 1, { outcome: "invalid_size" });
    return respond({ error: "UKURAN_GAMBAR_TIDAK_VALID" }, 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isAllowedImage(bytes, file.type)) {
    metric("receipt_scans.started", 1, { outcome: "invalid_image" });
    return respond({ error: "TIPE_GAMBAR_TIDAK_VALID" }, 415);
  }

  const admin = createSupabaseAdminClient();
  const extension = file.type === "image/png" ? "png" : "jpg";
  const id = crypto.randomUUID();
  const path = `${user.id}/${id}.${extension}`;
  const { data: registration, error: registrationError } = await admin.rpc(
    "register_receipt_scan",
    { p_owner_id: user.id, p_scan_id: id, p_storage_path: path },
  );
  if (registrationError || !registration?.[0]) {
    metric("receipt_scans.started", 1, { outcome: "registration_error" });
    return respond({ error: "PINDAI_BELUM_TERSIMPAN" }, 500);
  }
  if (!registration[0].allowed) {
    metric("receipt_scans.started", 1, { outcome: "quota_exhausted" });
    return respond({ error: "KUOTA_HABIS", tersisa: 0 }, 429);
  }

  const { error: uploadError } = await admin.storage
    .from("receipt-scans")
    .upload(path, bytes, {
      contentType: file.type,
      upsert: false,
      cacheControl: "no-store",
    });
  if (uploadError) {
    const { data: refunded, error: refundError } = await admin.rpc(
      "fail_receipt_scan",
      {
        p_owner_id: user.id,
        p_scan_id: id,
        p_error_code: "UPLOAD_GAGAL",
      },
    );
    if (refundError || !refunded) {
      console.error("Receipt upload quota refund failed", refundError);
      metric("receipt_scans.started", 1, { outcome: "refund_error" });
      return respond({ error: "KUOTA_BELUM_DIPULIHKAN" }, 500);
    }
    metric("receipt_scans.started", 1, { outcome: "upload_error" });
    return respond({ error: "GAMBAR_BELUM_TERUNGGAH" }, 500);
  }

  metric("receipt_scans.started", 1, { outcome: "success" });
  return respond({ id, tersisa: registration[0].tersisa }, 201);
}
