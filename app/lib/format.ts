/** Format angka dan rupiah gaya Indonesia, dipakai di server dan klien. */
export const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
export const num = (n: number) => n.toLocaleString("id-ID");

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** Tanggal dan jam waktu Indonesia Barat, mis. "9 Des 2026, 14.35 WIB". Kosong atau tidak valid menghasilkan "-". */
export function waktu(iso: string | number | undefined | null): string {
  if (iso === undefined || iso === null || iso === "") return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${Number(p.day)} ${BULAN[Number(p.month) - 1]} ${p.year}, ${p.hour}.${p.minute} WIB`;
}
