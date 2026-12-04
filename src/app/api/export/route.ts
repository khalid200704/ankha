import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const pageSize = 500;
const maxRows = 50_000;

type ExportRow = {
  jenis: string;
  id: string;
  tanggal: string;
  detail: string;
  nominal: number | string;
  status: string;
};

async function fetchAllPages<T>(
  load: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  label: string,
) {
  const rows: T[] = [];

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await load(from, from + pageSize - 1);
    if (error) {
      throw new Error(`${label}: ${error.message}`);
    }

    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) {
      return rows;
    }
    if (rows.length >= maxRows) {
      throw new Error(`${label}: jumlah baris ekspor melebihi batas.`);
    }
  }
}

async function fetchLookups<T>(
  ids: string[],
  load: (batch: string[]) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
  label: string,
) {
  const rows: T[] = [];

  for (let index = 0; index < ids.length; index += 100) {
    const { data, error } = await load(ids.slice(index, index + 100));
    if (error) {
      throw new Error(`${label}: ${error.message}`);
    }
    rows.push(...(data ?? []));
  }

  return rows;
}

function csvCell(value: string | number) {
  if (typeof value === "number") {
    return String(value);
  }

  const text = String(value);
  const safeText = /^[\u0000-\u0020]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

function toCsv(rows: ExportRow[]) {
  const header = ["Jenis data", "ID", "Tanggal", "Detail", "Nominal", "Status"];
  return [
    header,
    ...rows.map((row) => [
      row.jenis,
      row.id,
      row.tanggal,
      row.detail,
      row.nominal,
      row.status,
    ]),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

export async function GET() {
  const startedAt = performance.now();

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError && !isAuthSessionMissingError(userError)) {
      metric("account.export.completed", 1, { outcome: "auth_error" });
      return NextResponse.json(
        { error: "SESI_TIDAK_VALID" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (!user) {
      metric("account.export.completed", 1, { outcome: "unauthenticated" });
      return NextResponse.json(
        { error: "SESI_TIDAK_VALID" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const [transactions, budgets, contributions, shares, scans] =
      await Promise.all([
        fetchAllPages(
          (from, to) =>
            supabase
              .from("transactions")
              .select("id, tipe, nominal, tanggal, catatan, kategori_id")
              .eq("owner_id", user.id)
              .order("id")
              .range(from, to),
          "transactions",
        ),
        fetchAllPages(
          (from, to) =>
            supabase
              .from("budgets")
              .select("id, kategori_id, batas_bulanan, updated_at")
              .eq("owner_id", user.id)
              .order("id")
              .range(from, to),
          "budgets",
        ),
        fetchAllPages(
          (from, to) =>
            supabase
              .from("goal_contributions")
              .select("id, goal_id, nominal, jenis, catatan, created_at")
              .eq("user_id", user.id)
              .order("id")
              .range(from, to),
          "goal_contributions",
        ),
        fetchAllPages(
          (from, to) =>
            supabase
              .from("split_shares")
              .select("id, split_id, nominal, lunas_at, created_at")
              .eq("user_id", user.id)
              .order("id")
              .range(from, to),
          "split_shares",
        ),
        fetchAllPages(
          (from, to) =>
            supabase
              .from("receipt_scans")
              .select("id, status, tanggal, toko, total, created_at")
              .eq("owner_id", user.id)
              .order("id")
              .range(from, to),
          "receipt_scans",
        ),
      ]);

    const categoryIds = [
      ...new Set([
        ...transactions
          .map((row) => row.kategori_id)
          .filter((id): id is string => id !== null),
        ...budgets.map((row) => row.kategori_id),
      ]),
    ];
    const goalIds = [...new Set(contributions.map((row) => row.goal_id))];
    const splitIds = [...new Set(shares.map((row) => row.split_id))];

    const [categories, goals, splits] = await Promise.all([
      fetchLookups(
        categoryIds,
        (ids) => supabase.from("categories").select("id, nama").in("id", ids),
        "categories",
      ),
      fetchLookups(
        goalIds,
        (ids) => supabase.from("goals").select("id, nama").in("id", ids),
        "goals",
      ),
      fetchLookups(
        splitIds,
        (ids) => supabase.from("splits").select("id, judul").in("id", ids),
        "splits",
      ),
    ]);

    const categoryNames = new Map(categories.map((row) => [row.id, row.nama]));
    const goalNames = new Map(goals.map((row) => [row.id, row.nama]));
    const splitNames = new Map(splits.map((row) => [row.id, row.judul]));

    const rows: ExportRow[] = [
      ...transactions.map((row) => ({
        jenis: "transaksi",
        id: row.id,
        tanggal: row.tanggal,
        detail:
          row.catatan ?? categoryNames.get(row.kategori_id ?? "") ?? row.tipe,
        nominal: row.nominal,
        status: row.tipe,
      })),
      ...budgets.map((row) => ({
        jenis: "anggaran",
        id: row.id,
        tanggal: row.updated_at,
        detail: categoryNames.get(row.kategori_id) ?? "Kategori",
        nominal: row.batas_bulanan,
        status: "aktif",
      })),
      ...contributions.map((row) => ({
        jenis: "setoran_target",
        id: row.id,
        tanggal: row.created_at,
        detail:
          [goalNames.get(row.goal_id), row.jenis, row.catatan]
            .filter(Boolean)
            .join(" - ") || "Setoran target",
        nominal: row.nominal,
        status: row.jenis,
      })),
      ...shares.map((row) => ({
        jenis: "bagian_split",
        id: row.id,
        tanggal: row.created_at,
        detail: splitNames.get(row.split_id) ?? "Split bill",
        nominal: row.nominal,
        status: row.lunas_at ? "lunas" : "belum lunas",
      })),
      ...scans.map((row) => ({
        jenis: "pindai_struk",
        id: row.id,
        tanggal: row.tanggal ?? row.created_at,
        detail: row.toko ?? "Struk",
        nominal: row.total ?? "",
        status: row.status,
      })),
    ];

    const body = `\uFEFF${toCsv(rows)}`;
    const date = new Date().toISOString().slice(0, 10);
    metric("account.export.completed", 1, { outcome: "success" });
    metric("account.export.rows", rows.length);
    return new Response(body, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="ankha-export-${date}.csv"`,
        "Content-Type": "text/csv; charset=utf-8",
      },
    });
  } catch (error) {
    console.error("Account export failed", error);
    metric("account.export.completed", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "EKSPOR_TIDAK_DAPAT_DIBUAT" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    metric("account.export.duration_ms", performance.now() - startedAt);
  }
}
