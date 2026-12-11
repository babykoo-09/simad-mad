/**
 * Helper tanggal dinamis agar tidak menggunakan tanggal kadaluwarsa hardcoded.
 */
export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getOffsetDateIso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function getCurrentYear(): number {
  return new Date().getFullYear();
}
