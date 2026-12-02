"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { dokUrl } from "../dokumen/links";
import { isVerified } from "../auth/pengguna";
import { readSession } from "../auth/session";
import { notify } from "../notif/store";
import { currentOwner, type Result } from "../workshop/store";
import {
  GALLERY_LABEL_MAX,
  GALLERY_MAX,
  isCourier,
  isExpired,
  PAY_WINDOW_MS,
  type Product,
  PRODUCT_BLOCK_LABEL,
  productBlock,
  type ProductOrder,
  type ProductOrderStatus,
  SHIPPING_FEE,
  SHIPPING_LABEL,
  type ShippingKind,
  vaNumber,
} from "../../lib/domain/commerce";
import { rupiah } from "../../lib/format";
import { commitBatch, makeDataStore, plain } from "../../lib/cloud/store";

/**
 * Produk UMKM dan pesanannya, disimpan di localStorage (demo, sama seperti workshop dan pesanan lot).
 * Fungsi tulis membaca ulang sesi dan data tersimpan: hanya UMKM pemilik yang mengubah produk,
 * hanya Pengguna terverifikasi yang membeli, dan stok dicek lagi sebelum pesanan dibuat.
 */

// Mode Firebase: produk dibaca publik; pesanan hanya oleh pembeli, penjual, dan Admin.
const pr = makeDataStore<Product>({
  cloud: {
    collection: "products",
    idField: "id",
    // Admin membaca semua; UMKM hanya produknya sendiri; Pengguna membaca 24 terbaru lalu "Muat lagi" (hemat kuota baca)
    scope: (s) => (s?.role === "admin" ? [] : s?.role === "umkm" && s.uid ? [["ownerId", "==", s.uid]] : []),
    page: (s) => (s?.role === "admin" || s?.role === "umkm" ? null : { limit: 24, orderBy: ["createdAt", "desc"] }),
  },
});
const po = makeDataStore<ProductOrder>({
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
export const useProducts = () => useSyncExternalStore(pr.subscribe, pr.read, () => EMPTY_PR);
/** Muat 24 produk berikutnya di daftar publik. `hasMore` benar selama batas terisi penuh. */
export const useProductsMore = () => ({
  more: pr.more,
  hasMore: useSyncExternalStore(pr.subscribe, pr.hasMore, () => false),
});

const liveProducts = new Map<string, Product | null>();

/**
 * Satu produk menurut id. Daftar publik berasal dari katalog statis (bisa tertinggal), jadi dokumen aslinya dibaca sekali
 * (1 baca) untuk stok dan harga terbaru; sampai tiba, versi dari daftar dipakai. `pending` benar selama belum ada yang bisa ditampilkan.
 */
export function useProductById(id: string | null | undefined): { product: Product | undefined; pending: boolean } {
  const all = useProducts();
  const hit = id ? all.find((x) => x.id === id) : undefined;
  const [live, setLive] = useState<{ id: string; p: Product | null } | undefined>(() => (id && liveProducts.has(id) ? { id, p: liveProducts.get(id)! } : undefined));
  useEffect(() => {
    if (!id || live?.id === id) return;
    let on = true;
    void Promise.all([import("firebase/firestore"), import("../../lib/firebase")]).then(async ([fs, { firestore }]) => {
      const snap = await fs.getDoc(fs.doc(firestore(), "products", id)).catch(() => null);
      const p = snap?.exists() ? ({ ...(plain(snap.data()) as object), id } as Product) : null;
      liveProducts.set(id, p);
      if (on) setLive({ id, p });
    });
    return () => {
      on = false;
    };
  }, [id, live?.id]);
  const fresh = live?.id === id ? live?.p : undefined;
  return { product: fresh ?? hit, pending: !!id && !hit && live?.id !== id };
}
// Hanya pesanan yang masih menunggu bayar milik sesi ini. Dipakai pembatalan otomatis di setiap halaman, supaya tidak
// membaca seluruh riwayat pesanan (bisa ratusan untuk akun yang banyak transaksi).
const poPending = makeDataStore<ProductOrder>({
  cloud: {
    collection: "product_orders",
    idField: "id",
    scope: (s) =>
      !s?.uid ? null : s.role === "pengguna" ? [["buyerId", "==", s.uid], ["status", "==", "menunggu"]] : s.role === "umkm" ? [["sellerId", "==", s.uid], ["status", "==", "menunggu"]] : null,
  },
});
/** Daftar pesanan kosong yang identitasnya tetap, untuk halaman yang tidak membutuhkan riwayat pesanan (stok sudah ada di produk.held). */
export const NO_ORDERS: ProductOrder[] = EMPTY_PO;
export const usePendingOrders = () => useSyncExternalStore(poPending.subscribe, poPending.read, () => EMPTY_PO);

/** Baca satu dokumen produk dari Firestore (1 baca). */
async function readProductDoc(id: string): Promise<Product | undefined> {
  const [fs, { firestore }] = await Promise.all([import("firebase/firestore"), import("../../lib/firebase")]);
  const snap = await fs.getDoc(fs.doc(firestore(), "products", id)).catch(() => null);
  return snap?.exists() ? ({ ...(plain(snap.data()) as object), id } as Product) : undefined;
}

export const useProductOrders = () => useSyncExternalStore(po.subscribe, po.read, () => EMPTY_PO);

export type ProductInput = Pick<Product, "name" | "description" | "image" | "price" | "stock" | "unit" | "status"> & Partial<Pick<Product, "pickup" | "specs" | "crop" | "video" | "gallery">>;

/** Batas spesifikasi buatan penjual: baris kiri (nama) dan kanan (isi). */
export const SPEC_MAX = 12;
/** Buang baris spesifikasi yang kosong dan rapikan spasi. */
export const cleanSpecs = (specs: { k: string; v: string }[] = []) =>
  specs.map((x) => ({ k: x.k.trim(), v: x.v.trim() })).filter((x) => x.k || x.v);

/** Buang baris galeri tanpa foto dan rapikan nama. */
export const cleanGallery = (g: { label: string; src: string }[] = []) =>
  g.map((x) => ({ label: x.label.trim(), src: x.src })).filter((x) => x.src);

export function productErrors(p: ProductInput) {
  const e: Partial<Record<"name" | "description" | "price" | "stock" | "unit" | "specs" | "pickup" | "gallery", string>> = {};
  if (p.name.trim().length < 3) e.name = "Nama produk minimal 3 huruf.";
  if (p.description.trim().length < 20) e.description = "Deskripsi minimal 20 huruf.";
  if (!Number.isInteger(p.price) || p.price < 1000) e.price = "Harga minimal Rp1.000.";
  if (!Number.isInteger(p.stock) || p.stock < 0) e.stock = "Stok tidak boleh negatif.";
  if (!p.unit.trim()) e.unit = "Isi satuan, mis. pcs.";
  const sp = cleanSpecs(p.specs);
  if (sp.length > SPEC_MAX) e.specs = `Spesifikasi paling banyak ${SPEC_MAX} baris.`;
  else if (sp.some((x) => !x.k || !x.v)) e.specs = "Isi nama dan isi di tiap baris spesifikasi, atau hapus barisnya.";
  else if (sp.some((x) => x.k.length > 40 || x.v.length > 200)) e.specs = "Nama spesifikasi paling panjang 40 huruf dan isinya 200 huruf.";
  const gl = cleanGallery(p.gallery);
  if (gl.length > GALLERY_MAX) e.gallery = `Galeri paling banyak ${GALLERY_MAX} foto.`;
  else if (gl.some((x) => !x.label)) e.gallery = "Beri nama tiap foto di galeri, mis. Detail jahitan.";
  else if (gl.some((x) => x.label.length > GALLERY_LABEL_MAX)) e.gallery = `Nama foto paling panjang ${GALLERY_LABEL_MAX} huruf.`;
  if ((p.pickup ?? "").length > 200) e.pickup = "Alamat pengambilan paling panjang 200 huruf.";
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
    const held = old.held ?? 0; // jumlah yang sedang ditahan pesanan aktif
    if (input.stock < held) return { ok: false, error: `Stok tidak boleh di bawah ${held} yang sudah dipesan.` };
    const next = { ...old, ...input, specs: cleanSpecs(input.specs), gallery: cleanGallery(input.gallery), pickup: (input.pickup ?? "").trim(), seller };
    pr.write(list.map((p) => (p.id === id ? next : p)));
    return { ok: true, value: next };
  }
  const p: Product = { ...input, specs: cleanSpecs(input.specs), gallery: cleanGallery(input.gallery), pickup: (input.pickup ?? "").trim(), id: `pr-${Date.now().toString(36)}`, ownerId: owner, seller, createdAt: new Date().toISOString(), held: 0 };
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
  pr.local(pr.read().filter((x) => x.id !== id));
  po.local(next);
  commitBatch([...next.filter((o, i) => o !== before[i]).map(poToBatch), { col: "products", id, data: null }]);
  return { ok: true, value: null };
}

const orderId = (taken: Set<string>) => {
  for (;;) {
    const id = `PR-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.floor(Math.random() * 10)}`;
    if (!taken.has(id)) return id;
  }
};

/**
 * Buat pesanan produk "menunggu" dengan virtual account. `produk` = dokumen terbaru dari halaman checkout (dibaca langsung,
 * stok `held` terkini); bila tidak ada, dipakai dari daftar yang termuat.
 */
export function createOrder(productId: string, qty: number, address: string, note: string, shipping: ShippingKind = "jne", produk?: Product): Result<ProductOrder> {
  const s = readSession();
  const p = produk ?? pr.read().find((x) => x.id === productId);
  if (!p) return { ok: false, error: "Produk tidak ditemukan." };
  const orders = po.read();
  const user = s ? { role: s.role, verified: s.role === "pengguna" && isVerified(s.uid) } : null;
  const block = productBlock(p, orders, user, qty, address, shipping);
  if (block) return { ok: false, error: PRODUCT_BLOCK_LABEL[block] };
  if (!(shipping in SHIPPING_FEE)) return { ok: false, error: "Pilih cara terima: ambil sendiri, JNE, atau J&T." };
  const ongkir = SHIPPING_FEE[shipping];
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
    amount: qty * p.price + ongkir,
    address: isCourier(shipping) ? address.trim() : "",
    note: note.trim().slice(0, 300),
    status: "menunggu",
    va: vaNumber(),
    createdAt: new Date().toISOString(),
    shipping,
    ongkir,
    ...(shipping === "ambil" && p.pickup ? { pickup: p.pickup } : {}),
    expiresMs: Date.now() + PAY_WINDOW_MS,
  };
  // pesanan dan penahan stok ditulis dalam satu batch; aturan Firestore menolak bila stok tidak cukup
  const np = { ...p, held: (p.held ?? 0) + qty };
  po.local([o, ...orders]);
  pr.local(pr.read().map((x) => (x.id === p.id ? np : x)));
  commitBatch([poToBatch(o), prToBatch(np)]);
  return { ok: true, value: o };
}

/** Simulasi notifikasi PJP: pesanan produk dibayar. Pembeli dan penjual menerima notifikasi. */
export function payOrder(id: string): Result<ProductOrder> {
  const s = readSession();
  const o = po.read().find((x) => x.id === id);
  if (!o || !s || o.buyerId !== s.uid) return { ok: false, error: "Pesanan tidak ditemukan." };
  if (o.status !== "menunggu") return { ok: false, error: "Pesanan ini tidak menunggu pembayaran." };
  if (isExpired(o)) {
    expireOrders();
    return { ok: false, error: "Waktu pembayaran 15 menit habis, pesanan dibatalkan. Buat pesanan baru." };
  }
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
  // stok ditahan harus kembali dalam satu batch dengan pembatalan; bila produknya belum termuat di halaman ini, dibaca dulu (1 baca)
  const batal = (p: Product) => {
    const np = { ...p, held: Math.max(0, (p.held ?? o.qty) - o.qty) };
    po.local(po.read().map((x) => (x.id === id ? cancelled : x)));
    pr.local(pr.read().map((x) => (x.id === p.id ? np : x)));
    commitBatch([poToBatch(cancelled), prToBatch(np)]);
  };
  const p = pr.read().find((x) => x.id === o.productId);
  if (p) batal(p);
  else
    void readProductDoc(o.productId).then((doc) => {
      if (doc) batal(doc);
      else po.write(po.read().map((x) => (x.id === id ? cancelled : x)));
    });
  notify(o.sellerId, "Pesanan dibatalkan pembeli", `${o.name} membatalkan pesanan ${o.title}. Stok kembali tersedia.`, "/produk-saya");
  return { ok: true, value: null };
}

const setStatus = (id: string, patch: Partial<ProductOrder>) => po.write(po.read().map((x) => (x.id === id ? { ...x, ...patch } : x)));

/** Penjual mengemas pesanan yang sudah dibayar. */
export function packOrder(id: string): Result<null> {
  const owner = currentOwner();
  const o = po.read().find((x) => x.id === id);
  if (!owner || !o || o.sellerId !== owner) return { ok: false, error: "Pesanan ini bukan milikmu." };
  if (o.status !== "lunas") return { ok: false, error: "Hanya pesanan yang sudah dibayar yang bisa dikemas." };
  setStatus(id, { status: "dikemas", packedAt: new Date().toISOString() });
  notify(o.buyerId, "Pesanan dikemas", `${o.title} sedang dikemas penjual.`, "/pembelian");
  return { ok: true, value: null };
}

/** Penjual mengirim pesanan (kurir, dengan resi) atau menandainya siap diambil (ambil sendiri). */
export function shipOrder(id: string, resi = ""): Result<null> {
  const owner = currentOwner();
  const o = po.read().find((x) => x.id === id);
  if (!owner || !o || o.sellerId !== owner) return { ok: false, error: "Pesanan ini bukan milikmu." };
  if (o.status !== "dikemas") return { ok: false, error: "Kemas pesanan dulu sebelum dikirim." };
  const kurir = isCourier(o.shipping);
  const nomor = resi.trim();
  if (kurir && nomor.length < 6) return { ok: false, error: "Isi nomor resi dari kurir (minimal 6 karakter)." };
  setStatus(id, { status: "dikirim", shippedAt: new Date().toISOString(), ...(kurir ? { resi: nomor } : {}) });
  if (kurir) notify(o.buyerId, "Pesanan dikirim", `${o.title} dikirim lewat ${SHIPPING_LABEL[o.shipping!]}, resi ${nomor}.`, "/pembelian");
  else notify(o.buyerId, "Pesanan siap diambil", `${o.title} siap diambil${o.pickup ? ` di ${o.pickup}` : " di tempat penjual"}.`, "/pembelian");
  return { ok: true, value: null };
}

/** Pembeli mengonfirmasi pesanan sudah diterima (atau sudah diambil). */
export function receiveOrder(id: string): Result<null> {
  const s = readSession();
  const o = po.read().find((x) => x.id === id);
  if (!o || !s || o.buyerId !== s.uid) return { ok: false, error: "Pesanan tidak ditemukan." };
  if (o.status !== "dikirim") return { ok: false, error: "Pesanan ini belum dikirim atau sudah diterima." };
  setStatus(id, { status: "diterima", receivedAt: new Date().toISOString() });
  notify(o.sellerId, "Pesanan diterima pembeli", `${o.name} mengonfirmasi menerima ${o.title}.`, "/produk-saya");
  return { ok: true, value: null };
}

/**
 * Batalkan pesanan yang menunggu bayar dan sudah lewat 15 menit, lalu kembalikan stoknya. Dijalankan oleh pembeli,
 * atau penjual produknya, saat halaman terbuka (tanpa server, jadi pembatalan terjadi saat ada yang membuka aplikasi).
 * Aturan Firestore menolak pembatalan sebelum batas waktu. Mengembalikan jumlah yang dibatalkan.
 */
export async function expireOrders(): Promise<number> {
  const s = readSession();
  if (!s?.uid) return 0;
  // hanya pesanan yang masih menunggu bayar milik sesi ini (bukan seluruh riwayat pesanan)
  const mine = poPending.read().filter((o) => isExpired(o));
  for (const o of mine) {
    poPending.local(poPending.read().filter((x) => x.id !== o.id)); // jangan diproses dua kali
    // stok harus kembali dalam satu batch dengan pesanannya, jadi dokumen produk dibutuhkan (dari daftar, atau dibaca 1 kali)
    const p = pr.read().find((x) => x.id === o.productId) ?? (await readProductDoc(o.productId));
    if (!p) continue;
    const cancelled: ProductOrder = { ...o, status: "dibatalkan" };
    const np = { ...p, held: Math.max(0, (p.held ?? o.qty) - o.qty) };
    po.local(po.read().map((x) => (x.id === o.id ? cancelled : x)));
    pr.local(pr.read().map((x) => (x.id === p.id ? np : x)));
    commitBatch([poToBatch(cancelled), prToBatch(np)]);
    notify(o.buyerId, "Pesanan dibatalkan otomatis", `Pembayaran ${o.title} tidak masuk dalam 15 menit, jadi pesanan dibatalkan.`, "/pembelian");
  }
  return mine.length;
}

// Pesanan milik sesi ini untuk satu produk (mis. menentukan boleh menulis ulasan): satu query kecil per produk,
// bukan seluruh riwayat pesanan.
const ownOrdersStores = new Map<string, ReturnType<typeof makeDataStore<ProductOrder>>>();
export function useMyOrdersOf(productId: string): ProductOrder[] {
  let st = ownOrdersStores.get(productId);
  if (!st) {
    st = makeDataStore<ProductOrder>({
      cloud: { collection: "product_orders", idField: "id", scope: (s) => (s?.uid && s.role === "pengguna" ? [["buyerId", "==", s.uid], ["productId", "==", productId]] : null) },
    });
    ownOrdersStores.set(productId, st);
  }
  return useSyncExternalStore(st.subscribe, st.read, () => EMPTY_PO);
}
