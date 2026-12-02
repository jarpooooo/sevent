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
  /** tempat pengambilan untuk pembeli yang memilih ambil sendiri */
  pickup?: string;
  /** spesifikasi buatan penjual: baris kiri (nama) dan kanan (isi) */
  specs?: { k: string; v: string }[];
  /** pengaturan foto di daftar produk: zoom (1 sampai CROP_MAX) dan titik fokus x, y dalam persen */
  crop?: ProductCrop;
  /** video katalog (satu, opsional): alamat berkas di penyimpanan */
  video?: string;
  /** galeri foto tambahan di detail produk: tiap foto punya nama (mis. Detail jahitan), seperti baris spesifikasi */
  gallery?: { label: string; src: string }[];
};

/** Batas galeri foto tambahan per produk dan panjang nama fotonya. */
export const GALLERY_MAX = 5;
export const GALLERY_LABEL_MAX = 30;

export type ProductCrop = { zoom: number; x: number; y: number };
export const CROP_DEFAULT: ProductCrop = { zoom: 1, x: 50, y: 50 };
export const CROP_MAX = 3;
/** Gaya zoom di sekitar titik fokus; dipakai kartu produk dan pratinjau di formulir. */
export const cropStyle = (c?: ProductCrop): { transform: string; transformOrigin: string } => {
  const z = c ? Math.min(CROP_MAX, Math.max(1, c.zoom)) : 1;
  return { transform: `scale(${z})`, transformOrigin: `${c?.x ?? 50}% ${c?.y ?? 50}%` };
};

/**
 * Tahap pesanan produk: menunggu bayar, Dibayar (lunas), Dikemas, Dikirim (kurir JNE atau J&T) atau Siap diambil
 * (ambil sendiri), lalu Diterima (dikonfirmasi pembeli). "dibatalkan" bila dibatalkan pembeli atau habis waktu bayar.
 */
export type ProductOrderStatus = "menunggu" | "lunas" | "dikemas" | "dikirim" | "diterima" | "dibatalkan";

export const ORDER_STATUS_LABEL: Record<ProductOrderStatus, string> = {
  menunggu: "Menunggu pembayaran",
  lunas: "Dibayar",
  dikemas: "Dikemas",
  dikirim: "Dikirim",
  diterima: "Diterima",
  dibatalkan: "Dibatalkan",
};

/** Cara terima: ambil sendiri di tempat penjual, atau dikirim lewat JNE atau J&T. */
export type ShippingKind = "ambil" | "jne" | "jnt";
export const SHIPPING_LABEL: Record<ShippingKind, string> = { ambil: "Ambil sendiri", jne: "JNE", jnt: "J&T" };
/**
 * Ongkir tetap per cara terima (rupiah). Sementara Rp0 untuk semua; ubah di sini bila tarif contoh atau tarif asli dipakai.
 * Aturan Firestore menerima ongkir 0 sampai 100.000 dan memeriksa total = harga x jumlah + ongkir.
 */
export const SHIPPING_FEE: Record<ShippingKind, number> = { ambil: 0, jne: 0, jnt: 0 };
export const isCourier = (s: ShippingKind | undefined) => s === "jne" || s === "jnt";

/** Batas waktu bayar: pesanan atau tiket yang belum dibayar dibatalkan otomatis setelah 15 menit. */
export const PAY_WINDOW_MS = 15 * 60 * 1000;

/** Nama tahap sesuai cara terima: "Dikirim" untuk kurir, "Siap diambil" untuk ambil sendiri. */
export const orderStatusLabel = (o: Pick<ProductOrder, "status" | "shipping">) =>
  o.status === "dikirim" && o.shipping === "ambil" ? "Siap diambil" : ORDER_STATUS_LABEL[o.status];

/** Urutan tahap untuk garis pelacakan, sesuai cara terima. */
export const ORDER_TRACK = (shipping: ShippingKind | undefined) => [
  { s: "lunas" as const, t: "Dibayar", d: "Pembayaran diterima, penjual menyiapkan pesananmu." },
  { s: "dikemas" as const, t: "Dikemas", d: "Penjual mengemas pesananmu." },
  shipping === "ambil"
    ? { s: "dikirim" as const, t: "Siap diambil", d: "Ambil pesananmu di tempat penjual." }
    : { s: "dikirim" as const, t: "Dikirim", d: "Pesanan dalam perjalanan lewat kurir." },
  { s: "diterima" as const, t: "Diterima", d: "Kamu sudah menerima pesanan." },
];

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
  /** cara terima dan biaya kirim (rupiah). Pesanan lama tanpa kolom ini dianggap dikirim penjual, ongkir 0. */
  shipping?: ShippingKind;
  ongkir?: number;
  /** nomor resi kurir, diisi penjual saat dikirim */
  resi?: string;
  /** tempat pengambilan (ambil sendiri), salinan dari produk saat dipesan */
  pickup?: string;
  /** batas bayar (ms sejak epoch). Lewat batas dan masih menunggu, pesanan dibatalkan */
  expiresMs?: number;
  packedAt?: string;
  shippedAt?: string;
  receivedAt?: string;
};

/** Pesanan yang menunggu pembayaran dan sudah lewat batas waktunya. */
export const isExpired = (o: { status: string; expiresMs?: number }, now = Date.now()) => o.status === "menunggu" && !!o.expiresMs && now >= o.expiresMs;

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
  shipping: ShippingKind = "jne",
): ProductBlock | null {
  if (!user) return "masuk";
  if (user.role !== "pengguna") return "peran";
  if (!user.verified) return "verifikasi";
  if (p.status !== "aktif") return "nonaktif";
  const left = stockLeft(p, orders);
  if (left <= 0) return "habis";
  if (!Number.isInteger(qty) || qty < 1 || qty > left) return "jumlah";
  // alamat hanya wajib bila dikirim kurir; ambil sendiri memakai tempat pengambilan penjual
  if (isCourier(shipping) && address.trim().length < 10) return "alamat";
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
const PAID_ORDER = new Set(["lunas", "dikemas", "dikirim", "diterima"]);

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
