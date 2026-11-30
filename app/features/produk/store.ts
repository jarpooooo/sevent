"use client";

import { useSyncExternalStore } from "react";
import { dokUrl } from "../dokumen/links";
import { isVerified } from "../auth/pengguna";
import { readSession } from "../auth/session";
import { notify } from "../notif/store";
import { currentOwner, DEMO_OWNER, type Result } from "../workshop/store";
import {
  type Product,
  PRODUCT_BLOCK_LABEL,
  productBlock,
  type ProductOrder,
  type ProductOrderStatus,
  vaNumber,
} from "../../lib/domain/commerce";
import { isoDaysAgo, rupiah } from "../../lib/format";
import { media } from "../../lib/media";
import { CLOUD } from "../../lib/cloud/config";
import { commitBatch, makeDataStore } from "../../lib/cloud/store";

/**
 * Produk UMKM dan pesanannya, disimpan di localStorage (demo, sama seperti workshop dan pesanan lot).
 * Fungsi tulis membaca ulang sesi dan data tersimpan: hanya UMKM pemilik yang mengubah produk,
 * hanya Pengguna terverifikasi yang membeli, dan stok dicek lagi sebelum pesanan dibuat.
 */

/** Contoh demo: produk olahan perca dari UMKM. Harga dan stok rekaan. */
const SEED: Product[] = [
  {
    id: "pr-tote-denim",
    ownerId: DEMO_OWNER,
    seller: "Sari Jahit Rumahan",
    name: "Tote bag perca denim",
    description: "Tote bag dari potongan denim sisa produksi, dijahit tangan ganda. Ukuran 38 x 40 cm, tali 60 cm. Tiap tas punya susunan tambal yang berbeda.",
    image: media("produk/tote-denim.webp"),
    price: 85000,
    stock: 20,
    unit: "pcs",
    status: "aktif",
    createdAt: isoDaysAgo(30),
  },
  {
    id: "pr-pouch-patchwork",
    ownerId: DEMO_OWNER,
    seller: "Sari Jahit Rumahan",
    name: "Pouch patchwork katun",
    description: "Pouch serbaguna 20 x 14 cm dari perca katun motif, ritsleting logam dan lapisan dalam polos.",
    image: media("produk/pouch-patchwork.webp"),
    price: 35000,
    stock: 40,
    unit: "pcs",
    status: "aktif",
    createdAt: isoDaysAgo(25),
  },
  {
    id: "pr-keset-majun",
    ownerId: "umkm-lain",
    seller: "Kriya B",
    name: "Keset anyam majun",
    description: "Keset 40 x 60 cm dianyam dari perca majun. Tebal, menyerap air, bisa dicuci mesin.",
    image: media("produk/keset-majun.webp"),
    price: 45000,
    stock: 15,
    unit: "pcs",
    status: "aktif",
    createdAt: isoDaysAgo(20),
  },
];

const SEED_ORDERS: ProductOrder[] = [
  { id: "PR-DEMO01", productId: "pr-tote-denim", sellerId: DEMO_OWNER, buyerId: "demo-rina", name: "Rina Contoh", email: "rina@contoh.id", title: "Tote bag perca denim", seller: "Sari Jahit Rumahan", unit: "pcs", qty: 2, price: 85000, amount: 170000, address: "Jl. Contoh No. 4, Sleman", note: "", status: "dikirim", va: vaNumber(() => 0.2), createdAt: isoDaysAgo(9), paidAt: isoDaysAgo(9) },
  { id: "PR-DEMO02", productId: "pr-pouch-patchwork", sellerId: DEMO_OWNER, buyerId: "demo-dimas", name: "Dimas Contoh", email: "dimas@contoh.id", title: "Pouch patchwork katun", seller: "Sari Jahit Rumahan", unit: "pcs", qty: 3, price: 35000, amount: 105000, address: "Jl. Contoh No. 9, Kota Yogyakarta", note: "", status: "lunas", va: vaNumber(() => 0.7), createdAt: isoDaysAgo(1, 15), paidAt: isoDaysAgo(1, 15) },
  { id: "PR-DEMO03", productId: "pr-keset-majun", sellerId: DEMO_OWNER, buyerId: "demo-sinta", name: "Sinta Contoh", email: "sinta@contoh.id", title: "Keset majun rajut", seller: "Sari Jahit Rumahan", unit: "pcs", qty: 4, price: 45000, amount: 180000, address: "Jl. Contoh No. 7, Bantul", note: "", status: "dikirim", va: vaNumber(() => 0.5), createdAt: isoDaysAgo(22, 12), paidAt: isoDaysAgo(22, 12) },
  { id: "PR-DEMO04", productId: "pr-tote-denim", sellerId: DEMO_OWNER, buyerId: "demo-maya", name: "Maya Contoh", email: "maya@contoh.id", title: "Tote bag perca denim", seller: "Sari Jahit Rumahan", unit: "pcs", qty: 1, price: 85000, amount: 85000, address: "Jl. Contoh No. 2, Sleman", note: "", status: "dikirim", va: vaNumber(() => 0.7), createdAt: isoDaysAgo(33, 10), paidAt: isoDaysAgo(33, 10) },
  { id: "PR-DEMO05", productId: "pr-pouch-patchwork", sellerId: DEMO_OWNER, buyerId: "demo-bayu", name: "Bayu Contoh", email: "bayu@contoh.id", title: "Pouch patchwork katun", seller: "Sari Jahit Rumahan", unit: "pcs", qty: 6, price: 35000, amount: 210000, address: "Jl. Contoh No. 15, Kota Yogyakarta", note: "", status: "dikirim", va: vaNumber(() => 0.6), createdAt: isoDaysAgo(41, 14), paidAt: isoDaysAgo(41, 14) },
  { id: "PR-DEMO06", productId: "pr-keset-majun", sellerId: DEMO_OWNER, buyerId: "demo-lia", name: "Lia Contoh", email: "lia@contoh.id", title: "Keset majun rajut", seller: "Sari Jahit Rumahan", unit: "pcs", qty: 2, price: 45000, amount: 90000, address: "Jl. Contoh No. 21, Gunungkidul", note: "", status: "dikirim", va: vaNumber(() => 0.2), createdAt: isoDaysAgo(55, 11), paidAt: isoDaysAgo(55, 11) },
  { id: "PR-DEMO07", productId: "pr-tote-denim", sellerId: DEMO_OWNER, buyerId: "demo-fajar", name: "Fajar Contoh", email: "fajar@contoh.id", title: "Tote bag perca denim", seller: "Sari Jahit Rumahan", unit: "pcs", qty: 3, price: 85000, amount: 255000, address: "Jl. Contoh No. 30, Kulon Progo", note: "", status: "dikirim", va: vaNumber(() => 0.6), createdAt: isoDaysAgo(68, 9), paidAt: isoDaysAgo(68, 9) },
  { id: "PR-DEMO08", productId: "pr-pouch-patchwork", sellerId: DEMO_OWNER, buyerId: "demo-rina", name: "Rina Contoh", email: "rina@contoh.id", title: "Pouch patchwork katun", seller: "Sari Jahit Rumahan", unit: "pcs", qty: 5, price: 35000, amount: 175000, address: "Jl. Contoh No. 4, Sleman", note: "", status: "dikirim", va: vaNumber(() => 0.9), createdAt: isoDaysAgo(80, 13), paidAt: isoDaysAgo(80, 13) },
];

const LEGACY_PRODUCT_IMAGES: Record<string, [string, string]> = {
  "pr-tote-denim": ["/images/umkm.webp", media("produk/tote-denim.webp")],
  "pr-pouch-patchwork": ["/images/stage-1.webp", media("produk/pouch-patchwork.webp")],
  "pr-keset-majun": ["/images/handoff.webp", media("produk/keset-majun.webp")],
};

// Mode Firebase: produk dibaca publik; pesanan hanya oleh pembeli, penjual, dan Admin.
const pr = makeDataStore<Product>({
  local: {
    key: "kn-products-v1",
    seed: SEED,
    migrate: (items) =>
      items.map((p) => {
        const pair = LEGACY_PRODUCT_IMAGES[p.id];
        return pair && p.image === pair[0] ? { ...p, image: pair[1] } : p;
      }),
  },
  cloud: { collection: "products", idField: "id", scope: () => [] },
});
const po = makeDataStore<ProductOrder>({
  local: { key: "kn-product-orders-v1", seed: SEED_ORDERS },
  cloud: {
    collection: "product_orders",
    idField: "id",
    scope: (s) => (!s?.uid ? null : s.role === "admin" ? [] : s.role === "umkm" ? [["sellerId", "==", s.uid]] : [["buyerId", "==", s.uid]]),
  },
});
const EMPTY_PR: Product[] = [];
const EMPTY_PO: ProductOrder[] = [];
const prToBatch = (p: Product) => {
  const { id, ...rest } = p;
  return { col: "products", id, data: rest as Record<string, unknown> };
};
const poToBatch = (o: ProductOrder) => {
  const { id, ...rest } = o;
  return { col: "product_orders", id, data: rest as Record<string, unknown> };
};

// Snapshot server = data contoh: katalog produk ikut dirender ke HTML statis, lalu diganti data browser setelah hidrasi.
export const useProducts = () => useSyncExternalStore(pr.subscribe, pr.read, () => (CLOUD ? EMPTY_PR : SEED));
export const useProductOrders = () => useSyncExternalStore(po.subscribe, po.read, () => (CLOUD ? EMPTY_PO : SEED_ORDERS));

export type ProductInput = Pick<Product, "name" | "description" | "image" | "price" | "stock" | "unit" | "status">;

export function productErrors(p: ProductInput) {
  const e: Partial<Record<"name" | "description" | "price" | "stock" | "unit", string>> = {};
  if (p.name.trim().length < 3) e.name = "Nama produk minimal 3 huruf.";
  if (p.description.trim().length < 20) e.description = "Deskripsi minimal 20 huruf.";
  if (!Number.isInteger(p.price) || p.price < 1000) e.price = "Harga minimal Rp1.000.";
  if (!Number.isInteger(p.stock) || p.stock < 0) e.stock = "Stok tidak boleh negatif.";
  if (!p.unit.trim()) e.unit = "Isi satuan, mis. pcs.";
  return e;
}

export function saveProduct(input: ProductInput, seller: string, id?: string): Result<Product> {
  const owner = currentOwner();
  if (!owner) return { ok: false, error: "Hanya akun UMKM yang bisa mengelola produk." };
  const first = Object.values(productErrors(input))[0];
  if (first) return { ok: false, error: first };
  const list = pr.read();
  if (id) {
    const old = list.find((p) => p.id === id);
    if (!old || old.ownerId !== owner) return { ok: false, error: "Produk ini bukan milikmu." };
    const held = po.read().filter((o) => o.productId === id && o.status !== "dibatalkan").reduce((n, o) => n + o.qty, 0);
    if (input.stock < held) return { ok: false, error: `Stok tidak boleh di bawah ${held} yang sudah dipesan.` };
    const next = { ...old, ...input, seller };
    pr.write(list.map((p) => (p.id === id ? next : p)));
    return { ok: true, value: next };
  }
  const p: Product = { ...input, id: `pr-${Date.now().toString(36)}`, ownerId: owner, seller, createdAt: new Date().toISOString(), ...(CLOUD ? { held: 0 } : {}) };
  pr.write([p, ...list]);
  return { ok: true, value: p };
}

const ownProduct = (id: string) => {
  const owner = currentOwner();
  const p = pr.read().find((x) => x.id === id);
  return owner && p && p.ownerId === owner ? p : null;
};

export function setProductStatus(id: string, status: Product["status"]): Result<null> {
  if (!ownProduct(id)) return { ok: false, error: "Produk ini bukan milikmu." };
  pr.write(pr.read().map((x) => (x.id === id ? { ...x, status } : x)));
  return { ok: true, value: null };
}

/** Hapus produk. Pesanan yang belum dibayar ikut dibatalkan; pesanan lunas tetap tersimpan (nota memakai salinan data). */
export function deleteProduct(id: string): Result<null> {
  if (!ownProduct(id)) return { ok: false, error: "Produk ini bukan milikmu." };
  const before = po.read();
  const next = before.map((o) => (o.productId === id && o.status === "menunggu" ? { ...o, status: "dibatalkan" as ProductOrderStatus } : o));
  if (CLOUD) {
    pr.local(pr.read().filter((x) => x.id !== id));
    po.local(next);
    commitBatch([...next.filter((o, i) => o !== before[i]).map(poToBatch), { col: "products", id, data: null }]);
    return { ok: true, value: null };
  }
  pr.write(pr.read().filter((x) => x.id !== id));
  po.write(next);
  return { ok: true, value: null };
}

const orderId = (taken: Set<string>) => {
  for (;;) {
    const id = `PR-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.floor(Math.random() * 10)}`;
    if (!taken.has(id)) return id;
  }
};

/** Buat pesanan produk "menunggu" dengan virtual account. Stok ditahan sampai dibayar atau dibatalkan. */
export function createOrder(productId: string, qty: number, address: string, note: string): Result<ProductOrder> {
  const s = readSession();
  const p = pr.read().find((x) => x.id === productId);
  if (!p) return { ok: false, error: "Produk tidak ditemukan." };
  const orders = po.read();
  const user = s ? { role: s.role, verified: s.role === "pengguna" && isVerified(s.uid) } : null;
  const block = productBlock(p, orders, user, qty, address);
  if (block) return { ok: false, error: PRODUCT_BLOCK_LABEL[block] };
  const o: ProductOrder = {
    id: orderId(new Set(orders.map((x) => x.id))),
    productId,
    sellerId: p.ownerId,
    buyerId: s!.uid!,
    name: s!.name ?? "",
    email: s!.email ?? "",
    title: p.name,
    seller: p.seller,
    unit: p.unit,
    qty,
    price: p.price,
    amount: qty * p.price,
    address: address.trim(),
    note: note.trim().slice(0, 300),
    status: "menunggu",
    va: vaNumber(),
    createdAt: new Date().toISOString(),
  };
  if (CLOUD) {
    // pesanan dan penahan stok ditulis dalam satu batch; aturan Firestore menolak bila stok tidak cukup
    const np = { ...p, held: (p.held ?? 0) + qty };
    po.local([o, ...orders]);
    pr.local(pr.read().map((x) => (x.id === p.id ? np : x)));
    commitBatch([poToBatch(o), prToBatch(np)]);
  } else po.write([o, ...orders]);
  return { ok: true, value: o };
}

/** Simulasi notifikasi PJP: pesanan produk dibayar. Pembeli dan penjual menerima notifikasi. */
export function payOrder(id: string): Result<ProductOrder> {
  const s = readSession();
  const o = po.read().find((x) => x.id === id);
  if (!o || !s || o.buyerId !== s.uid) return { ok: false, error: "Pesanan tidak ditemukan." };
  if (o.status !== "menunggu") return { ok: false, error: "Pesanan ini tidak menunggu pembayaran." };
  const next: ProductOrder = { ...o, status: "lunas", paidAt: new Date().toISOString() };
  po.write(po.read().map((x) => (x.id === id ? next : x)));
  notify(o.buyerId, "Pembayaran berhasil", `${rupiah(o.amount)} untuk ${o.title}. Penjual menyiapkan pesananmu.`, dokUrl("nota-produk", o.id));
  notify(o.sellerId, "Pesanan produk dibayar", `${o.name} membayar ${rupiah(o.amount)} untuk ${o.qty} ${o.unit} ${o.title}.`, `/pendapatan/detail?jenis=produk&id=${o.id}`);
  return { ok: true, value: next };
}

export function cancelOrder(id: string): Result<null> {
  const s = readSession();
  const o = po.read().find((x) => x.id === id);
  if (!o || !s || o.buyerId !== s.uid) return { ok: false, error: "Pesanan tidak ditemukan." };
  if (o.status !== "menunggu") return { ok: false, error: "Pesanan yang sudah dibayar tidak bisa dibatalkan dari sini." };
  const cancelled: ProductOrder = { ...o, status: "dibatalkan" };
  const p = pr.read().find((x) => x.id === o.productId);
  if (CLOUD && p) {
    const np = { ...p, held: Math.max(0, (p.held ?? o.qty) - o.qty) };
    po.local(po.read().map((x) => (x.id === id ? cancelled : x)));
    pr.local(pr.read().map((x) => (x.id === p.id ? np : x)));
    commitBatch([poToBatch(cancelled), prToBatch(np)]);
  } else po.write(po.read().map((x) => (x.id === id ? cancelled : x)));
  return { ok: true, value: null };
}

/** Penjual menandai pesanan lunas sudah dikirim. */
export function shipOrder(id: string): Result<null> {
  const owner = currentOwner();
  const o = po.read().find((x) => x.id === id);
  if (!owner || !o || o.sellerId !== owner) return { ok: false, error: "Pesanan ini bukan milikmu." };
  if (o.status !== "lunas") return { ok: false, error: "Hanya pesanan lunas yang bisa dikirim." };
  po.write(po.read().map((x) => (x.id === id ? { ...x, status: "dikirim" as ProductOrderStatus } : x)));
  notify(o.buyerId, "Pesanan dikirim", `${o.title} sedang dikirim ke ${o.address}.`, `/pembelian`);
  return { ok: true, value: null };
}
