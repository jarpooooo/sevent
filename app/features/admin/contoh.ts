import { LOTS } from "../../lib/data/seed/lots";
import type { Sale } from "../../lib/domain/commerce";
import type { PabrikLedgerRecord } from "../../lib/domain/pabrik-analytics";
import { isMaterialConnect } from "../../lib/domain/types";

/**
 * Data contoh yang dibangkitkan otomatis untuk akun contoh demo di panel Admin, supaya laporannya langsung terisi.
 * Deterministik dari id akun (id sama = data sama) dan selalu ditandai contoh demo. Bukan transaksi nyata.
 */
const ANCHOR = Date.UTC(2026, 10, 30, 6, 0, 0);
const DAY = 86_400_000;

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353) << 13 | h >>> 19;
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, a: readonly T[]) => a[Math.floor(r() * a.length)]!;
const at = (r: () => number, maxDays: number) => new Date(ANCHOR - Math.floor(r() * maxDays * DAY) - Math.floor(r() * 10) * 3_600_000).toISOString();

const BUYERS = ["Rina Contoh", "Dimas Contoh", "Ayu Contoh", "Sinta Contoh", "Bayu Contoh", "Maya Contoh", "Fajar Contoh", "Lia Contoh"];
const WORKSHOPS = [
  { title: "Menjahit tote bag dari perca denim", price: 75000 },
  { title: "Anyam majun untuk kerajinan", price: 35000 },
];
const PRODUK = [
  { title: "Tote bag perca denim", price: 85000, unit: "pcs" },
  { title: "Pouch patchwork katun", price: 35000, unit: "pcs" },
  { title: "Keset anyam majun", price: 45000, unit: "pcs" },
];

/** Penjualan workshop dan produk satu UMKM selama sekitar 3 bulan. */
export function contohSales(id: string): Sale[] {
  const r = rng(`sales:${id}`);
  const n = 9 + Math.floor(r() * 6);
  return Array.from({ length: n }, (_, i): Sale => {
    const buyer = pick(r, BUYERS);
    const email = `${buyer.split(" ")[0]!.toLowerCase()}@contoh.id`;
    const paidAt = at(r, 85);
    if (r() < 0.4) {
      const w = pick(r, WORKSHOPS);
      return { kind: "workshop", ref: `WS-CONTOH-${String(i + 1).padStart(3, "0")}`, title: w.title, buyer, email, qty: 1, unit: "tiket", amount: w.price, paidAt };
    }
    const p = pick(r, PRODUK);
    const qty = 1 + Math.floor(r() * 5);
    return { kind: "produk", ref: `PR-CONTOH-${String(i + 1).padStart(3, "0")}`, title: p.title, buyer, email, qty, unit: p.unit, amount: p.price * qty, paidAt };
  }).sort((a, b) => b.paidAt.localeCompare(a.paidAt));
}

const UMKM_BUYERS = ["Kriya B, Sleman", "Tas Jogja Kreasi, Kota Yogyakarta", "Konveksi Mandiri, Bantul", "Batik Gunungkidul", "Rumah Perca, Kulon Progo"];

/** Penjualan lot Grade A-B satu pabrik selama sekitar 3 bulan. Lot dan harga diambil dari katalog contoh. */
export function contohLedger(id: string): PabrikLedgerRecord[] {
  const r = rng(`ledger:${id}`);
  const lots = LOTS.filter((l) => !isMaterialConnect(l) && l.model === "tetap" && l.price);
  const n = 10 + Math.floor(r() * 7);
  return Array.from({ length: n }, (_, i) => {
    const lot = pick(r, lots);
    const qty = 5 * (2 + Math.floor(r() * 12));
    const when = at(r, 85);
    return {
      id: `KN-C${String(i + 1).padStart(3, "0")}`,
      slug: lot.slug,
      title: lot.title,
      category: lot.category,
      grade: lot.grade,
      qty,
      unit: lot.unit,
      unitPrice: lot.price!,
      total: qty * lot.price!,
      status: (3 + Math.floor(r() * 3)) as 3 | 4 | 5,
      createdAt: when,
      paidAt: when,
      buyerName: pick(r, UMKM_BUYERS),
      sample: true,
    };
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
