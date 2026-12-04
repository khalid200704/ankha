import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "SESI_TIDAK_VALID" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  const { id } = await params;
  const { data: scan } = await supabase
    .from("receipt_scans")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();
  if (!scan) {
    return NextResponse.json(
      { error: "PINDAI_TIDAK_DITEMUKAN" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }
  const { data, error } = await supabase.storage
    .from("receipt-scans")
    .createSignedUrl(scan.storage_path, 300);
  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: "PRATINJAU_BELUM_TERSEDIA" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    { url: data.signedUrl },
    { headers: { "Cache-Control": "no-store" } },
  );
}
