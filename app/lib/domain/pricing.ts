import type { Lot, Pickup } from "./types";

/**
 * Aturan harga dan komisi: logika murni (tanpa React, tanpa I/O) yang dipakai klien dan server.
 * Server memakai ulang fungsi yang sama untuk memvalidasi pesanan, jadi angka di layar dan di
 * backend tidak bisa berbeda.
 */

const isConnectLot = (lot: Partial<Pick<Lot, "category" | "grade">>) =>
  lot.grade !== undefined &&
  lot.grade !== "E" &&
  (lot.category === "Mixed Textile Scraps" || lot.grade === "C" || lot.grade === "D");

/** Komisi platform 2% dari nilai barang, ditanggung pabrik (bukan UMKM). Tidak berlaku untuk Material Connect (Rp0). */
export const COMMISSION_RATE = 0.02;
export const commission = (total: number) => Math.round(total * COMMISSION_RATE);
export const factoryNet = (total: number) => total - commission(total);

/** Harga satuan per kg untuk satu lot. Lot Material Connect (Grade C dan D) selalu Rp0. */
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
      commission: number;
      factoryNet: number;
      /** ambil sendiri Rp0; diantar: ongkir dihitung setelah alamat dikonfirmasi */
      shipping: "Rp0" | "dihitung-kemudian";
    }
  | { ok: false; errors: string[] };

/** Menghitung dan memvalidasi pesanan berbayar (Grade A dan B). Lot Material Connect (Grade C dan D) tidak melalui checkout. */
export function quote(lot: Lot, qty: number, pickup: Pickup): Quote {
  if (isConnectLot(lot)) {
    return {
      ok: false,
      errors: ["Lot Material Connect (Grade C dan D) disalurkan gratis (Rp0) tanpa checkout."],
    };
  }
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
    commission: commission(subtotal),
    factoryNet: factoryNet(subtotal),
    shipping: pickup === "ambil" ? "Rp0" : "dihitung-kemudian",
  };
}
