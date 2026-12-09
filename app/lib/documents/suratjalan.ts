import type { Lot, Order } from "../domain/types";

/**
 * Surat jalan: nomor dan data pengangkutan yang tidak ada di sistem (armada, kendaraan, pengemudi, jam muat).
 * Semuanya diturunkan dari nomor pesanan, jadi hasilnya sama setiap kali dokumen dibuka, tidak berubah saat dimuat ulang.
 * Rujukan pabean resmi tidak dibuat di sini: tetap dari data EXIM.
 */

/** Hash kecil yang stabil dari teks, untuk memilih nilai yang sama setiap kali. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const pick = <T,>(list: readonly T[], seed: number, shift = 0): T => list[(seed >>> shift) % list.length]!;

const yymm = (iso: string) => {
  const d = new Date(iso);
  const t = Number.isNaN(d.getTime()) ? new Date() : d;
  return `${String(t.getFullYear()).slice(2)}${String(t.getMonth() + 1).padStart(2, "0")}`;
};
const suffixOf = (o: Pick<Order, "id">) => o.id.replace(/^[A-Za-z]+-/, "");

/** Nomor surat jalan dari kode lot (produknya), bulan pesanan, dan nomor pesanan. Contoh: SJ/DM-024/2612/F1SOEI */
export const nomorSuratJalan = (o: Pick<Order, "id" | "code" | "createdAt">) => `SJ/${o.code}/${yymm(o.createdAt)}/${suffixOf(o)}`;

/** Nomor yang diisi di pesanan: surat jalan bila diantar, kode pickup bila diambil sendiri. */
export const nomorKirim = (o: Pick<Order, "id" | "code" | "createdAt" | "pickup">) =>
  o.pickup === "kirim" ? nomorSuratJalan(o) : `PK/${o.code}/${yymm(o.createdAt)}/${suffixOf(o)}`;

const PENGEMUDI = [
  "Slamet Riyadi", "Agus Setiawan", "Budi Santoso", "Wahyu Hidayat", "Eko Prasetyo", "Joko Susilo", "Sugeng Widodo",
  "Hendra Kurniawan", "Andi Saputra", "Rudi Hartono", "Tri Wahyudi", "Dwi Nugroho", "Bambang Supriyadi", "Fajar Ramadhan",
] as const;

const EXIM = ["Rina Kusumawardani", "Dewi Anggraeni", "Yoga Pratama", "Siti Nurhaliza", "Arif Rahman Hakim"] as const;

/** Kode wilayah pelat menurut provinsi pabrik. */
const PELAT: Record<string, string> = {
  "di yogyakarta": "AB", yogyakarta: "AB", "jawa tengah": "H", "jawa barat": "D", "jawa timur": "L", "dki jakarta": "B",
  jakarta: "B", banten: "A", bali: "DK", "sumatera utara": "BK", "sumatera barat": "BA", "sulawesi selatan": "DD",
};
const HURUF = "ABCDEFGHJKLMNPRSTUVWXYZ".split("");

type Armada = { jenis: string; pelat: string; pengemudi: string };

/** Kendaraan menurut berat muatan, lengkap dengan pelat dan pengemudi. */
function armada(o: Order, provinsi: string, penerima: string): Armada {
  const h = hash(o.id);
  const kg = o.unit === "kg" ? o.qty : o.qty * 25;
  const jenis = kg <= 150 ? "Pick-up bak terbuka (Suzuki Carry)" : kg <= 600 ? "Mobil box (Mitsubishi L300)" : "Truk engkel (Mitsubishi Colt Diesel)";
  const kode = PELAT[provinsi.trim().toLowerCase()] ?? "AB";
  const pelat = `${kode} ${1000 + (h % 9000)} ${pick(HURUF, h, 5)}${pick(HURUF, h, 11)}`;
  const kirim = o.pickup === "kirim";
  return { jenis: kirim ? jenis : "Kendaraan penerima", pelat, pengemudi: kirim ? pick(PENGEMUDI, h, 3) : penerima };
}

/** Jam muat: pagi hari kerja berikutnya setelah pesanan dibayar (atau dibuat), dan perkiraan tiba beberapa jam kemudian. */
function jadwal(o: Order) {
  const h = hash(o.id);
  const dasar = new Date(o.paidAt ?? o.createdAt);
  const mulai = Number.isNaN(dasar.getTime()) ? new Date() : dasar;
  const muat = new Date(mulai);
  muat.setDate(muat.getDate() + 1);
  if (muat.getDay() === 0) muat.setDate(muat.getDate() + 1); // Minggu geser ke Senin
  muat.setHours(8 + (h % 3), pick([0, 10, 15, 20, 30, 40, 45], h, 7), 0, 0);
  const tiba = new Date(muat);
  tiba.setHours(tiba.getHours() + 2 + (h % 4), pick([0, 15, 30, 45], h, 9));
  return { muat: muat.toISOString(), tiba: tiba.toISOString() };
}

export type SuratJalanData = {
  nomor: string;
  armadaNama: (pabrik: string) => string;
  kendaraan: Armada;
  muat: string;
  tiba: string;
  /** jenis dan jumlah kemasan bila pabrik belum mengisinya: karung berisi sekitar 25 kg */
  kemasanBawaan: { jenis: string; jumlah: number };
  beratKotorBawaan: number;
  eximNamaBawaan: string;
};

export function dataSuratJalan(o: Order, opts: { lot?: Pick<Lot, "title">; provinsi?: string; penerima?: string }): SuratJalanData {
  const h = hash(o.id);
  const jumlah = Math.max(1, Math.ceil((o.unit === "kg" ? o.qty : o.qty * 25) / 25));
  const j = jadwal(o);
  return {
    nomor: nomorSuratJalan(o),
    armadaNama: (pabrik) => (pabrik.trim() ? `Armada ${pabrik.trim()}` : "Armada pabrik"),
    kendaraan: armada(o, opts.provinsi ?? "", opts.penerima ?? ""),
    muat: j.muat,
    tiba: j.tiba,
    kemasanBawaan: { jenis: "karung", jumlah },
    beratKotorBawaan: Math.round((o.unit === "kg" ? o.qty : o.qty * 25) * 1.02 * 10) / 10,
    eximNamaBawaan: pick(EXIM, h, 13),
  };
}
