export function formatRupiah(nominal: number): string {
  if (!Number.isFinite(nominal)) {
    throw new RangeError("Nominal harus berupa angka yang valid");
  }

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nominal);
}

export function parseRupiah(input: string): number | null {
  const angka = input.replace(/[^\d]/g, "");
  if (!angka) {
    return null;
  }

  const nominal = Number(angka);
  return Number.isSafeInteger(nominal) ? nominal : null;
}
