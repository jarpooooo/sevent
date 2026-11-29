/** Format angka dan rupiah gaya Indonesia, dipakai di server dan klien. */
export const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
export const num = (n: number) => n.toLocaleString("id-ID");

/** Waktu ISO `days` hari lalu pada jam tertentu (tanggal contoh demo yang mengikuti hari ini). */
export function isoDaysAgo(days: number, hour = 10) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}
