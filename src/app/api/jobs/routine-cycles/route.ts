import { metric } from "@vercel/functions";
import { handleSchedule } from "@vercel/schedules";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const POST = handleSchedule(async () => {
  const startedAt = performance.now();

  try {
    const admin = createSupabaseAdminClient();
    const { data: inserted, error } = await admin.rpc(
      "create_current_routine_cycles",
    );
    if (error) throw error;

    metric("goals.routine_cycle_runs", 1, { outcome: "success" });
    metric("goals.routine_cycles_created", inserted);
  } catch (error) {
    console.error("Routine goal cycle creation failed", error);
    metric("goals.routine_cycle_runs", 1, { outcome: "error" });
    throw error;
  } finally {
    metric("goals.routine_cycle_duration_ms", performance.now() - startedAt);
  }
});
