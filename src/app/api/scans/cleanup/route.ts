import { metric } from "@vercel/functions";
import { handleSchedule } from "@vercel/schedules";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const BATCH_SIZE = 100;

export const POST = handleSchedule(async () => {
  const startedAt = performance.now();
  const admin = createSupabaseAdminClient();
  const cutoff = new Date().toISOString();

  try {
    const { data: expired, error: listError } = await admin
      .from("receipt_scans")
      .select("id, owner_id, status, storage_path")
      .lt("expires_at", cutoff)
      .order("expires_at")
      .limit(BATCH_SIZE);
    if (listError) throw listError;

    for (const scan of expired ?? []) {
      if (scan.status === "memuat" || scan.status === "memproses") {
        const { error } = await admin.rpc("fail_receipt_scan", {
          p_owner_id: scan.owner_id,
          p_scan_id: scan.id,
          p_error_code: "KEDALUWARSA",
        });
        if (error) throw error;
      }
    }

    const expiredScans = expired ?? [];
    for (let index = 0; index < expiredScans.length; index += 100) {
      const paths = expiredScans
        .slice(index, index + 100)
        .map((scan) => scan.storage_path);
      if (paths.length === 0) continue;

      const { error } = await admin.storage.from("receipt-scans").remove(paths);
      if (error) throw error;
    }

    if (expiredScans.length > 0) {
      const { error } = await admin
        .from("receipt_scans")
        .delete()
        .in(
          "id",
          expiredScans.map((scan) => scan.id),
        )
        .lt("expires_at", cutoff);
      if (error) throw error;
    }

    metric("receipt_scans.cleanup_runs", 1, { outcome: "success" });
    metric("receipt_scans.cleanup_count", expiredScans.length);
  } catch (error) {
    console.error("Expired receipt scan cleanup failed", error);
    metric("receipt_scans.cleanup_runs", 1, { outcome: "error" });
    throw error;
  } finally {
    metric("receipt_scans.cleanup_duration_ms", performance.now() - startedAt);
  }
});
