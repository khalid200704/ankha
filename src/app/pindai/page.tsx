import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { PindaiStruk } from "./PindaiStruk";

export default function PindaiPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-lg p-6">
          <p>Memuat pindai struk...</p>
        </main>
      }
    >
      <PindaiStrukPage />
    </Suspense>
  );
}

async function PindaiStrukPage() {
  await connection();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error && !isAuthSessionMissingError(error)) {
    throw new Error("Status login tidak dapat dimuat.");
  }
  if (!user) redirect("/masuk");

  const { data: quota, error: quotaError } = await supabase.rpc(
    "get_scan_quota",
    { p_owner_id: user.id },
  );
  if (quotaError || !quota?.[0]) {
    throw new Error("Kuota pindai tidak dapat dimuat.");
  }

  const categories = await supabase
    .from("categories")
    .select("id, nama")
    .order("nama");

  return (
    <PindaiStruk
      tersisa={quota[0].tersisa}
      categories={categories.data ?? []}
    />
  );
}
