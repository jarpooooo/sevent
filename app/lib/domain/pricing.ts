import type { Lot } from "./types";

/**
 * Aturan harga dan potongan marketplace: logika murni (tanpa React, tanpa I/O) yang dipakai klien dan server.
 * Server memakai ulang fungsi yang sama untuk memvalidasi pesanan, jadi angka di layar dan di
 * backend tidak bisa berbeda.
 */

const isConnectLot = (lot: Partial<Pick<Lot, "category" | "grade">>) =>
  lot.grade !== undefined &&
  (lot.category === "Perca campuran" || lot.grade >= "C");

/**
 * Komisi platform: satu angka tetap 5% dari nilai tiap transaksi berbayar (lot pabrik, produk, dan workshop UMKM).
 * Transaksi Rp0 (Perca gratis) otomatis berkomisi Rp0. Semua perhitungan dan teks komisi merujuk ke sini.
 */
export const COMMISSION_RATE = 0.05;
export const COMMISSION_PCT = `${Math.round(COMMISSION_RATE * 100)}%`;
/** Potongan marketplace atas penjualan lot, diambil dari penjualan pabrik (bukan UMKM). Tidak berlaku untuk Perca gratis (Rp0). */
export const MARKETPLACE_CUT_RATE = COMMISSION_RATE;
export const marketplaceCut = (total: number) => Math.round(total * MARKETPLACE_CUT_RATE);
/** Yang diterima pabrik dari satu penjualan setelah potongan marketplace. */
export const factoryNet = (total: number) => total - marketplaceCut(total);

/** Harga satuan per kg untuk satu lot. Lot Perca gratis (Grade C, D, dan E) selalu Rp0. */
export const unitPriceOf = (lot: Lot) => (isConnectLot(lot) ? 0 : (lot.price ?? 0));

/** Langkah ubah jumlah: 5 kg, atau 1 kg untuk lot ber-MOQ kecil. */
export const stepOf = (lot: Lot) => (lot.moq < 5 ? 1 : 5);

/** Jumlah awal: 25 kg atau MOQ bila lebih besar, dibatasi stok. */
export function defaultQty(lot: Lot) {
  return Math.min(Math.max(lot.moq, 25), lot.stock);
}

export type Quote =
  | {
      ok: true;
      qty: number;
      unitPrice: number;
      subtotal: number;
      marketplaceCut: number;
      factoryNet: number;
      /** ambil sendiri dan diantar pabrik sama-sama gratis */
      shipping: "Rp0";
    }
  | { ok: false; errors: string[] };

/** Menghitung dan memvalidasi pesanan berbayar (Grade A dan B). Lot Perca gratis (Grade C, D, dan E) tidak melalui checkout. */
export function quote(lot: Lot, qty: number): Quote {
  // Lot Grade C sampai E dipesan seperti lot biasa lewat checkout, hanya harganya Rp0 (unitPriceOf) dan potongan marketplace-nya 0.
  const errors: string[] = [];
  // stok tersisa di bawah MOQ: boleh beli sisanya, tapi minimal 1
  const min = Math.max(1, Math.min(lot.moq, lot.stock));
  if (!Number.isInteger(qty)) errors.push("Jumlah harus bilangan bulat.");
  else if (lot.stock <= 0) errors.push("Stok habis.");
  else {
    if (qty < min) errors.push(`Jumlah minimal ${min} ${lot.unit}.`);
    if (qty > lot.stock) errors.push(`Stok hanya ${lot.stock} ${lot.unit}.`);
  }
  if (errors.length) return { ok: false, errors };
  const unitPrice = unitPriceOf(lot);
  const subtotal = qty * unitPrice;
  return {
    ok: true,
    qty,
    unitPrice,
    subtotal,
    marketplaceCut: marketplaceCut(subtotal),
    factoryNet: factoryNet(subtotal),
    shipping: "Rp0",
  };
}
