/**
 * Penjualan UMKM: produk, pesanan produk, rekap pendapatan, dan komisi platform 5%.
 * Logika murni (tanpa React, tanpa I/O), dipakai UI, store, dan laporan penghasilan.
 * Komisi UMKM (5%) terpisah dari komisi pabrik untuk lot (2%, lihat pricing.ts).
 */
import type { Workshop, WorkshopTicket } from "./workshop";

export const UMKM_COMMISSION_RATE = 0.05;
export const umkmCommission = (omzet: number) => Math.round(omzet * UMKM_COMMISSION_RATE);

export type ProductStatus = "aktif" | "nonaktif";

export type Product = {
  id: string;
  ownerId: string;
  /** nama usaha penjual */
  seller: string;
  name: string;
  description: string;
  image: string;
  /** rupiah per satuan */
  price: number;
  stock: number;
  /** jumlah yang ditahan pesanan aktif (mode Firebase: penghitung publik, karena pembeli hanya membaca pesanannya sendiri) */
  held?: number;
  unit: string;
  status: ProductStatus;
  createdAt: string;
};

export type ProductOrderStatus = "menunggu" | "lunas" | "dikirim" | "dibatalkan";

export const ORDER_STATUS_LABEL: Record<ProductOrderStatus, string> = {
  menunggu: "Menunggu pembayaran",
  lunas: "Lunas, disiapkan penjual",
  dikirim: "Dikirim",
  dibatalkan: "Dibatalkan",
};

export type ProductOrder = {
  id: string;
  productId: string;
  sellerId: string;
  buyerId: string;
  name: string;
  email: string;
  /** salinan saat dipesan, supaya nota tetap utuh walau produk diubah atau dihapus */
  title: string;
  seller: string;
  unit: string;
  qty: number;
  price: number;
  amount: number;
  address: string;
  note: string;
  status: ProductOrderStatus;
  va: string;
  createdAt: string;
  paidAt?: string;
};

/** Stok tersedia: stok dikurangi pesanan yang belum dibatalkan (pesanan menunggu bayar ikut menahan stok). */
export const stockLeft = (p: Product, orders: ProductOrder[]) =>
  Math.max(0, p.stock - (p.held ?? orders.filter((o) => o.productId === p.id && o.status !== "dibatalkan").reduce((n, o) => n + o.qty, 0)));

export type ProductBlock = "masuk" | "peran" | "verifikasi" | "nonaktif" | "habis" | "jumlah" | "alamat";

export const PRODUCT_BLOCK_LABEL: Record<ProductBlock, string> = {
  masuk: "Masuk untuk membeli",
  peran: "Khusus akun Pengguna",
  verifikasi: "Verifikasi akun dulu",
  nonaktif: "Produk tidak dijual",
  habis: "Stok habis",
  jumlah: "Jumlah melebihi stok",
  alamat: "Isi alamat pengiriman",
};

/** Alasan pembelian produk ditolak, atau null bila boleh. Sama dengan aturan tiket: Pengguna terverifikasi. */
export function productBlock(
  p: Product,
  orders: ProductOrder[],
  user: { role: string; verified: boolean } | null,
  qty: number,
  address: string,
): ProductBlock | null {
  if (!user) return "masuk";
  if (user.role !== "pengguna") return "peran";
  if (!user.verified) return "verifikasi";
  if (p.status !== "aktif") return "nonaktif";
  const left = stockLeft(p, orders);
  if (left <= 0) return "habis";
  if (!Number.isInteger(qty) || qty < 1 || qty > left) return "jumlah";
  if (address.trim().length < 10) return "alamat";
  return null;
}

/** Nomor virtual account contoh (16 digit, awalan 8077 seperti pesanan lot). */
export const vaNumber = (rand: () => number = Math.random) =>
  `8077${Array.from({ length: 12 }, () => Math.floor(rand() * 10)).join("")}`;

export type SaleKind = "workshop" | "produk";
export const SALE_KIND_LABEL: Record<SaleKind, string> = { workshop: "Workshop", produk: "Produk" };

/** Satu transaksi berhasil milik UMKM, dari tiket workshop berbayar atau pesanan produk lunas. */
export type Sale = {
  kind: SaleKind;
  /** kode tiket atau id pesanan produk */
  ref: string;
  title: string;
  buyer: string;
  email: string;
  qty: number;
  unit: string;
  amount: number;
  paidAt: string;
};

const PAID_TICKET = new Set(["lunas", "dikonfirmasi"]);
const PAID_ORDER = new Set(["lunas", "dikirim"]);

/** Transaksi berhasil milik `ownerId`, terbaru dulu. Tiket gratis bukan transaksi pembayaran, jadi tidak ikut. */
export function salesOf(
  ownerId: string,
  workshops: Workshop[],
  tickets: WorkshopTicket[],
  orders: ProductOrder[],
): Sale[] {
  const mine = new Map(workshops.filter((w) => w.ownerId === ownerId).map((w) => [w.id, w]));
  const fromTickets: Sale[] = tickets
    .filter((t) => mine.has(t.workshopId) && PAID_TICKET.has(t.status) && t.amount > 0)
    .map((t) => ({
      kind: "workshop",
      ref: t.code,
      title: mine.get(t.workshopId)!.title,
      buyer: t.name,
      email: t.email,
      qty: t.qty,
      unit: "tiket",
      amount: t.amount,
      paidAt: t.paidAt ?? t.createdAt,
    }));
  const fromOrders: Sale[] = orders
    .filter((o) => o.sellerId === ownerId && PAID_ORDER.has(o.status))
    .map((o) => ({
      kind: "produk",
      ref: o.id,
      title: o.title,
      buyer: o.name,
      email: o.email,
      qty: o.qty,
      unit: o.unit,
      amount: o.amount,
      paidAt: o.paidAt ?? o.createdAt,
    }));
  return [...fromTickets, ...fromOrders].sort((a, b) => b.paidAt.localeCompare(a.paidAt));
}

export type SalesSummary = { omzet: number; count: number; komisi: number; bersih: number };

/** Komisi dihitung per sumber (workshop, produk) lalu dijumlah, supaya total laporan sama dengan jumlah barisnya. */
export function summarize(sales: Sale[]): SalesSummary {
  const omzet = sales.reduce((n, s) => n + s.amount, 0);
  const by = (k: SaleKind) => sales.filter((s) => s.kind === k).reduce((n, s) => n + s.amount, 0);
  const komisi = umkmCommission(by("workshop")) + umkmCommission(by("produk"));
  return { omzet, count: sales.length, komisi, bersih: omzet - komisi };
}

/** "2026-11" dari tanggal ISO menurut waktu lokal (bukan UTC), untuk menyaring laporan per bulan. */
export function monthOf(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
