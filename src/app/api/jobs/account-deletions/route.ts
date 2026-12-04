import { metric } from "@vercel/functions";
import { handleSchedule } from "@vercel/schedules";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

async function assertNoError(
  result: { error: { message: string } | null },
  operation: string,
) {
  if (result.error) {
    throw new Error(`${operation}: ${result.error.message}`);
  }
}

async function transferGoalOwnership(
  admin: AdminClient,
  userId: string,
  goalId: string,
  transferCreator: boolean,
) {
  const { data: members, error } = await admin
    .from("goal_members")
    .select("user_id, peran")
    .eq("goal_id", goalId)
    .eq("status", "aktif")
    .neq("user_id", userId)
    .order("joined_at");
  if (error) throw error;

  const nextAdmin =
    members.find((member) => member.peran === "admin") ?? members[0];
  if (!nextAdmin) {
    if (transferCreator) {
      await assertNoError(
        await admin.from("goals").update({ creator_id: null }).eq("id", goalId),
        "Could not detach goal creator",
      );
    }
    return;
  }

  await assertNoError(
    await admin
      .from("goal_members")
      .update({ peran: "anggota" })
      .eq("goal_id", goalId)
      .eq("user_id", userId),
    "Could not demote deleting goal member",
  );
  await assertNoError(
    await admin
      .from("goal_members")
      .update({ peran: "admin" })
      .eq("goal_id", goalId)
      .eq("user_id", nextAdmin.user_id),
    "Could not promote replacement goal admin",
  );
  if (transferCreator) {
    await assertNoError(
      await admin
        .from("goals")
        .update({ creator_id: nextAdmin.user_id })
        .eq("id", goalId),
      "Could not transfer goal creator",
    );
  }
}

async function transferCircleOwnership(
  admin: AdminClient,
  userId: string,
  circleId: string,
  transferCreator: boolean,
) {
  const { data: members, error } = await admin
    .from("circle_members")
    .select("user_id, peran")
    .eq("circle_id", circleId)
    .eq("status", "aktif")
    .neq("user_id", userId)
    .order("joined_at");
  if (error) throw error;

  const nextAdmin =
    members.find((member) => member.peran === "admin") ?? members[0];
  if (!nextAdmin) {
    if (transferCreator) {
      await assertNoError(
        await admin
          .from("circles")
          .update({ creator_id: null })
          .eq("id", circleId),
        "Could not detach circle creator",
      );
    }
    return;
  }

  await assertNoError(
    await admin
      .from("circle_members")
      .update({ peran: "anggota" })
      .eq("circle_id", circleId)
      .eq("user_id", userId),
    "Could not demote deleting circle member",
  );
  await assertNoError(
    await admin
      .from("circle_members")
      .update({ peran: "admin" })
      .eq("circle_id", circleId)
      .eq("user_id", nextAdmin.user_id),
    "Could not promote replacement circle admin",
  );
  if (transferCreator) {
    await assertNoError(
      await admin
        .from("circles")
        .update({ creator_id: nextAdmin.user_id })
        .eq("id", circleId),
      "Could not transfer circle creator",
    );
  }
}

async function deletePersonalGoal(admin: AdminClient, goalId: string) {
  const { data: withdrawals, error: withdrawalsError } = await admin
    .from("goal_withdrawals")
    .select("id")
    .eq("goal_id", goalId);
  if (withdrawalsError) throw withdrawalsError;

  const withdrawalIds = (withdrawals ?? []).map((row) => row.id);
  if (withdrawalIds.length > 0) {
    await assertNoError(
      await admin
        .from("goal_votes")
        .delete()
        .in("withdrawal_id", withdrawalIds),
      "Could not delete goal withdrawal votes",
    );
  }

  const { data: requests, error: requestsError } = await admin
    .from("goal_delete_requests")
    .select("id")
    .eq("goal_id", goalId);
  if (requestsError) throw requestsError;

  const requestIds = (requests ?? []).map((row) => row.id);
  if (requestIds.length > 0) {
    await assertNoError(
      await admin
        .from("goal_delete_votes")
        .delete()
        .in("request_id", requestIds),
      "Could not delete goal deletion votes",
    );
  }

  for (const [table, label] of [
    ["goal_contributions", "contributions"],
    ["goal_withdrawals", "withdrawals"],
    ["goal_delete_requests", "deletion requests"],
    ["goal_events", "events"],
    ["goal_cycles", "cycles"],
    ["goal_members", "members"],
  ] as const) {
    const { error } = await admin.from(table).delete().eq("goal_id", goalId);
    if (error)
      throw new Error(
        `Could not delete personal goal ${label}: ${error.message}`,
      );
  }

  await assertNoError(
    await admin.from("goals").delete().eq("id", goalId),
    "Could not delete personal goal",
  );
}

async function processAccountDeletion(admin: AdminClient, userId: string) {
  const { data: scans, error: scansError } = await admin
    .from("receipt_scans")
    .select("storage_path")
    .eq("owner_id", userId);
  if (scansError) throw scansError;

  const paths = (scans ?? []).map((scan) => scan.storage_path);
  for (let index = 0; index < paths.length; index += 100) {
    const { error } = await admin.storage
      .from("receipt-scans")
      .remove(paths.slice(index, index + 100));
    if (error) throw error;
  }

  const { data: goals, error: goalsError } = await admin
    .from("goals")
    .select("id, jenis")
    .eq("creator_id", userId);
  if (goalsError) throw goalsError;

  for (const goal of goals ?? []) {
    if (goal.jenis === "bersama") {
      await transferGoalOwnership(admin, userId, goal.id, true);
    } else {
      await deletePersonalGoal(admin, goal.id);
    }
  }

  const { data: adminGoals, error: adminGoalsError } = await admin
    .from("goal_members")
    .select("goal_id")
    .eq("user_id", userId)
    .eq("peran", "admin")
    .eq("status", "aktif");
  if (adminGoalsError) throw adminGoalsError;
  for (const { goal_id: goalId } of adminGoals ?? []) {
    if (!(goals ?? []).some((goal) => goal.id === goalId)) {
      await transferGoalOwnership(admin, userId, goalId, false);
    }
  }

  const { data: circles, error: circlesError } = await admin
    .from("circles")
    .select("id")
    .eq("creator_id", userId);
  if (circlesError) throw circlesError;
  for (const circle of circles ?? []) {
    await transferCircleOwnership(admin, userId, circle.id, true);
  }

  const { data: adminCircles, error: adminCirclesError } = await admin
    .from("circle_members")
    .select("circle_id")
    .eq("user_id", userId)
    .eq("peran", "admin")
    .eq("status", "aktif");
  if (adminCirclesError) throw adminCirclesError;
  for (const { circle_id: circleId } of adminCircles ?? []) {
    if (!(circles ?? []).some((circle) => circle.id === circleId)) {
      await transferCircleOwnership(admin, userId, circleId, false);
    }
  }

  const { data: withdrawals, error: withdrawalsError } = await admin
    .from("goal_withdrawals")
    .select("id")
    .eq("diminta_oleh", userId);
  if (withdrawalsError) throw withdrawalsError;
  const withdrawalIds = (withdrawals ?? []).map((row) => row.id);
  if (withdrawalIds.length > 0) {
    await assertNoError(
      await admin
        .from("goal_votes")
        .delete()
        .in("withdrawal_id", withdrawalIds),
      "Could not delete votes for account withdrawal requests",
    );
  }

  const { data: deletionRequests, error: deletionRequestsError } = await admin
    .from("goal_delete_requests")
    .select("id")
    .eq("diminta_oleh", userId);
  if (deletionRequestsError) throw deletionRequestsError;
  const deletionRequestIds = (deletionRequests ?? []).map((row) => row.id);
  if (deletionRequestIds.length > 0) {
    await assertNoError(
      await admin
        .from("goal_delete_votes")
        .delete()
        .in("request_id", deletionRequestIds),
      "Could not delete votes for account goal deletion requests",
    );
  }

  await assertNoError(
    await admin
      .from("goal_contributions")
      .update({ user_id: null })
      .eq("user_id", userId),
    "Could not anonymize goal contributions",
  );
  await assertNoError(
    await admin
      .from("split_shares")
      .update({ user_id: null })
      .eq("user_id", userId),
    "Could not anonymize split shares",
  );

  const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId);
  if (deleteUserError) throw deleteUserError;
}

export const POST = handleSchedule(async () => {
  const startedAt = performance.now();

  try {
    const admin = createSupabaseAdminClient();
    const { data: dueAccounts, error } = await admin
      .from("profiles")
      .select("user_id")
      .not("dihapus_pada", "is", null)
      .lte("dihapus_pada", new Date().toISOString())
      .order("dihapus_pada")
      .limit(100);
    if (error) throw error;

    let failed = 0;
    for (const { user_id: userId } of dueAccounts ?? []) {
      try {
        await processAccountDeletion(admin, userId);
      } catch (error) {
        failed += 1;
        console.error("Scheduled account deletion failed", error);
      }
    }

    if (failed > 0) {
      metric(
        "account.deletion.job_accounts_processed",
        (dueAccounts ?? []).length - failed,
      );
      metric("account.deletion.job_accounts_failed", failed);
      throw new Error(`${failed} scheduled account deletion(s) failed.`);
    }

    metric("account.deletion.job_runs", 1, { outcome: "success" });
    metric(
      "account.deletion.job_accounts_processed",
      (dueAccounts ?? []).length,
    );
  } catch (error) {
    console.error("Scheduled account deletion job failed", error);
    metric("account.deletion.job_runs", 1, { outcome: "error" });
    throw error;
  } finally {
    metric("account.deletion.job_duration_ms", performance.now() - startedAt);
  }
});
