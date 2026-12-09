// Uji firestore.rules di emulator: serangan harus ditolak, alur sah harus lolos.
import fs from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc, deleteDoc, writeBatch, increment } from "firebase/firestore";

const env = await initializeTestEnvironment({
  projectId: "demo-kainara",
  // host dan port dibaca dari FIRESTORE_EMULATOR_HOST yang diisi `firebase emulators:exec`
  firestore: { rules: fs.readFileSync(process.argv[2] ?? "../../firestore.rules", "utf8") },
});
const now = Date.now();
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  for (const [uid, role] of [["umkmA", "umkm"], ["umkmB", "umkm"], ["pabrikP", "pabrik"], ["penggunaU", "pengguna"], ["penggunaV", "pengguna"]]) {
    await setDoc(doc(db, "users", uid), { role, name: uid, emailVerifiedAt: "2026-01-01" });
    await setDoc(doc(db, "profiles", uid), { approvedAt: "2026-01-01" });
  }
  await setDoc(doc(db, "lots", "L"), { ownerId: "pabrikP", status: "tayang", stock: 10, held: 0, price: 1000 });
  await setDoc(doc(db, "products", "X"), { ownerId: "umkmA", status: "aktif", price: 5000, stock: 5, held: 0 });
  await setDoc(doc(db, "workshops", "W"), { ownerId: "umkmA", status: "buka", quota: 3, sold: 0, price: 10000 });
  // pesanan yang sudah lunas (tahap 1) untuk uji tahap
  await setDoc(doc(db, "orders", "O1"), { buyerId: "umkmB", sellerId: "pabrikP", slug: "L", qty: 1, price: 1000, status: 1, statusPengeluaran: "terpenuhi" });
  await setDoc(doc(db, "product_orders", "PO-live"), { buyerId: "penggunaV", sellerId: "umkmA", productId: "X", qty: 1, status: "menunggu", expiresMs: now + 600000 });
  await setDoc(doc(db, "workshop_tickets", "T-wait"), { userId: "penggunaV", ownerId: "umkmA", workshopId: "W", status: "menunggu", expiresMs: now + 600000 });
  await setDoc(doc(db, "workshop_tickets", "T-paid"), { userId: "penggunaV", ownerId: "umkmA", workshopId: "W", status: "lunas" });
});

const as = (uid) => env.authenticatedContext(uid).firestore();
let pass = 0, fail = 0;
const t = async (name, p, ok) => {
  try { await (ok ? assertSucceeds(p) : assertFails(p)); pass++; console.log("ok  ", name); }
  catch (e) { fail++; console.log("FAIL", name, String(e.message).slice(0, 160)); }
};

const B = as("umkmB"), P = as("pabrikP"), U = as("penggunaU"), A = as("umkmA");

// --- lots.held ---
await t("UMKM lain menolkan/mengisi held lot tanpa pesanan ditolak", updateDoc(doc(B, "lots", "L"), { held: 10 }), false);
let b = writeBatch(B);
b.set(doc(B, "orders", "O2"), { buyerId: "umkmB", sellerId: "pabrikP", slug: "L", qty: 2, price: 1000, status: 0, expiresMs: now + 3600e3, statusPengeluaran: "terpenuhi" });
b.update(doc(B, "lots", "L"), { heldBy: "O2", held: increment(2) });
await t("UMKM membuat pesanan + held dalam satu batch lolos", b.commit(), true);
await t("pakai ulang pesanan lama sebagai jangkar ditolak", updateDoc(doc(B, "lots", "L"), { heldBy: "O2", held: increment(-2) }), false);
b = writeBatch(B);
b.update(doc(B, "orders", "O2"), { cancelledAt: "x", cancelledBy: "umkm" });
b.update(doc(B, "lots", "L"), { heldBy: "O2", held: increment(-2) });
await t("UMKM membatalkan pesanan + held kembali lolos", b.commit(), true);

// --- products.held ---
await t("Pengguna mengubah held produk tanpa pesanan ditolak", updateDoc(doc(U, "products", "X"), { held: 5 }), false);
b = writeBatch(U);
b.set(doc(U, "product_orders", "PO1"), { buyerId: "penggunaU", status: "menunggu", productId: "X", sellerId: "umkmA", qty: 1, price: 5000, shipping: "jne", ongkir: 0, amount: 5000, expiresMs: now + 15 * 60e3 });
b.update(doc(U, "products", "X"), { heldBy: "PO1", held: increment(1) });
await t("Pengguna membuat pesanan produk + held lolos", b.commit(), true);
b = writeBatch(U);
b.update(doc(U, "product_orders", "PO1"), { status: "dibatalkan" });
b.update(doc(U, "products", "X"), { heldBy: "PO1", held: increment(-1) });
await t("Pengguna membatalkan pesanan produk lolos", b.commit(), true);
await t("penjual membatalkan pesanan yang belum lewat batas ditolak", updateDoc(doc(A, "product_orders", "PO-live"), { status: "dibatalkan" }), false);

// --- workshops.sold ---
await t("Pengguna menurunkan sold tanpa tiket ditolak", updateDoc(doc(U, "workshops", "W"), { sold: increment(-1) }), false);
b = writeBatch(U);
b.set(doc(U, "workshop_tickets", "T1"), { userId: "penggunaU", ownerId: "umkmA", workshopId: "W", status: "menunggu", amount: 10000, expiresMs: now + 15 * 60e3 });
b.update(doc(U, "workshops", "W"), { soldBy: "T1", sold: increment(1) });
await t("Pengguna membeli tiket + sold lolos", b.commit(), true);
b = writeBatch(U);
b.update(doc(U, "workshop_tickets", "T1"), { status: "dibatalkan" });
b.update(doc(U, "workshops", "W"), { soldBy: "T1", sold: increment(-1) });
await t("Pengguna membatalkan tiket + sold kembali lolos", b.commit(), true);
await t("pakai ulang tiket batal sebagai jangkar ditolak", updateDoc(doc(U, "workshops", "W"), { soldBy: "T1", sold: increment(1) }), false);
await t("penyelenggara konfirmasi hadir tiket belum dibayar ditolak", updateDoc(doc(A, "workshop_tickets", "T-wait"), { status: "dikonfirmasi" }), false);
await t("penyelenggara konfirmasi hadir tiket lunas lolos", updateDoc(doc(A, "workshop_tickets", "T-paid"), { status: "dikonfirmasi" }), true);

// --- orders: tahap & Compliance Lock ---
await t("UMKM memajukan tahap pabrik (simulasi) ditolak", updateDoc(doc(B, "orders", "O1"), { status: 2 }), false);
await t("UMKM mengubah status pengeluaran ditolak", updateDoc(doc(B, "orders", "O1"), { statusPengeluaran: "terpenuhi", resi: "x" }), false);
await t("pabrik menyiapkan (1 ke 2) lolos", updateDoc(doc(P, "orders", "O1"), { status: 2 }), true);
await t("EXIM pabrik menahan pesanan lolos", updateDoc(doc(P, "orders", "O1"), { statusPengeluaran: "ditahan" }), true);
await t("pabrik mengirim saat ditahan (Compliance Lock) ditolak", updateDoc(doc(P, "orders", "O1"), { status: 3 }), false);
await t("EXIM menyatakan terpenuhi lolos", updateDoc(doc(P, "orders", "O1"), { statusPengeluaran: "terpenuhi" }), true);
await t("pabrik mengirim setelah terpenuhi lolos", updateDoc(doc(P, "orders", "O1"), { status: 3 }), true);
await t("UMKM konfirmasi diterima tanpa cap waktu ditolak", updateDoc(doc(B, "orders", "O1"), { status: 4, receivedBy: "umkm" }), false);
await t("UMKM konfirmasi diterima lolos", updateDoc(doc(B, "orders", "O1"), { status: 4, receivedBy: "umkm", receivedAt: "x", receivedMs: Date.now() }), true);
await t("pabrik menyelesaikan sebelum masa komplain 48 jam ditolak", updateDoc(doc(P, "orders", "O1"), { status: 5 }), false);

// --- ulasan produk: balas berkali-kali, ubah dengan riwayat, hapus ---
await env.withSecurityRulesDisabled(async (c) => {
  await setDoc(doc(c.firestore(), "product_orders", "PO-rev"), { buyerId: "penggunaU", sellerId: "umkmA", productId: "X", qty: 1, status: "dikirim" });
  await setDoc(doc(c.firestore(), "orders", "O-rev"), { buyerId: "umkmB", sellerId: "pabrikP", slug: "L", qty: 1, price: 1000, status: 4 });
});
const V = as("penggunaV");
const T0 = "2026-12-01T00:00:00.000Z", T1 = "2026-12-02T00:00:00.000Z", T2 = "2026-12-03T00:00:00.000Z";
const rv = { productId: "X", orderId: "PO-rev", buyerId: "penggunaU", sellerId: "umkmA", name: "U", rating: 2, text: "kainnya tipis sekali", createdAt: T0 };
await t("pembeli menulis ulasan produk lolos", setDoc(doc(U, "product_reviews", "PO-rev"), rv), true);
const rp = (db, id, authorId, role) => setDoc(doc(db, "review_replies", id), { reviewId: "PO-rev", productId: "X", authorId, role, name: authorId, text: `balasan ${id}`, createdAt: T0 });
await t("penjual membalas ulasan lolos", rp(A, "rp1", "umkmA", "penjual"), true);
await t("pembeli membalas balik lolos", rp(U, "rp2", "penggunaU", "pembeli"), true);
await t("penjual membalas lagi (kedua kali) lolos", rp(A, "rp3", "umkmA", "penjual"), true);
await t("pembeli membalas lagi (kedua kali) lolos", rp(U, "rp4", "penggunaU", "pembeli"), true);
await t("orang lain membalas ulasan ditolak", rp(V, "rp5", "penggunaV", "pembeli"), false);
const v0 = { rating: 2, text: rv.text, at: T0 };
const e1 = { rating: 4, text: "sudah diganti penjual, bagus", editedAt: T1, history: [v0] };
await t("penjual mengubah ulasan pembeli ditolak", updateDoc(doc(A, "product_reviews", "PO-rev"), e1), false);
await t("pembeli mengubah ulasan + riwayat lolos", updateDoc(doc(U, "product_reviews", "PO-rev"), e1), true);
const v1 = { rating: 4, text: e1.text, at: T1 };
await t("ubah tanpa menyimpan versi lama ditolak", updateDoc(doc(U, "product_reviews", "PO-rev"), { rating: 5, text: "diam-diam diganti", editedAt: T2 }), false);
await t("ubah dengan riwayat palsu ditolak", updateDoc(doc(U, "product_reviews", "PO-rev"), { rating: 5, text: "versi ketiga ulasan", editedAt: T2, history: [v0, { ...v1, text: "bukan teks lama" }] }), false);
await t("ubah sambil mengganti pembeli ditolak", updateDoc(doc(U, "product_reviews", "PO-rev"), { rating: 5, text: "versi ketiga ulasan", editedAt: T2, history: [v0, v1], buyerId: "penggunaV" }), false);
await t("ubah kedua kali + riwayat lolos", updateDoc(doc(U, "product_reviews", "PO-rev"), { rating: 5, text: "versi ketiga ulasan", editedAt: T2, history: [v0, v1] }), true);
await t("pembeli mengubah balasannya + riwayat lolos", updateDoc(doc(U, "review_replies", "rp2"), { text: "balasan diubah", editedAt: T1, history: [{ text: "balasan rp2", at: T0 }] }), true);
await t("penjual mengubah balasan pembeli ditolak", updateDoc(doc(A, "review_replies", "rp4"), { text: "x", editedAt: T1, history: [{ text: "balasan rp4", at: T0 }] }), false);
await t("penjual menghapus balasan pembeli ditolak", deleteDoc(doc(A, "review_replies", "rp2")), false);
await t("penjual menghapus balasannya sendiri lolos", deleteDoc(doc(A, "review_replies", "rp3")), true);
await t("penjual menghapus ulasan pembeli ditolak", deleteDoc(doc(A, "product_reviews", "PO-rev")), false);
await t("pembeli menghapus balasan penjual tanpa menghapus ulasan ditolak", deleteDoc(doc(U, "review_replies", "rp1")), false);
b = writeBatch(U);
for (const id of ["rp1", "rp2", "rp4"]) b.delete(doc(U, "review_replies", id));
b.delete(doc(U, "product_reviews", "PO-rev"));
await t("pembeli menghapus ulasan + semua balasannya lolos", b.commit(), true);

// --- ulasan lot: pabrik ikut membalas, ubah, hapus ---
const lv = { lotSlug: "L", orderId: "O-rev", buyerId: "umkmB", sellerId: "pabrikP", name: "B", rating: 3, text: "kainnya agak kusut", createdAt: T0 };
await t("UMKM menulis ulasan lot lolos", setDoc(doc(B, "lot_reviews", "O-rev"), lv), true);
const lr = (db, id, authorId, role) => setDoc(doc(db, "lot_review_replies", id), { reviewId: "O-rev", lotSlug: "L", authorId, role, name: authorId, text: `balasan ${id}`, createdAt: T0 });
await t("pabrik membalas ulasan lot lolos", lr(P, "lr1", "pabrikP", "pabrik"), true);
await t("UMKM membalas balik lolos", lr(B, "lr2", "umkmB", "umkm"), true);
await t("pabrik membalas lagi lolos", lr(P, "lr3", "pabrikP", "pabrik"), true);
await t("pabrik mengubah ulasan UMKM ditolak", updateDoc(doc(P, "lot_reviews", "O-rev"), { rating: 5, text: "bagus sekali kok", editedAt: T1, history: [{ rating: 3, text: lv.text, at: T0 }] }), false);
await t("UMKM mengubah ulasan lot + riwayat lolos", updateDoc(doc(B, "lot_reviews", "O-rev"), { rating: 4, text: "setelah dicuci rapi", editedAt: T1, history: [{ rating: 3, text: lv.text, at: T0 }] }), true);
await t("pabrik mengubah balasannya + riwayat lolos", updateDoc(doc(P, "lot_review_replies", "lr1"), { text: "maaf, kami ganti", editedAt: T1, history: [{ text: "balasan lr1", at: T0 }] }), true);
b = writeBatch(B);
for (const id of ["lr1", "lr2", "lr3"]) b.delete(doc(B, "lot_review_replies", id));
b.delete(doc(B, "lot_reviews", "O-rev"));
await t("UMKM menghapus ulasan lot + semua balasannya lolos", b.commit(), true);

// --- notifikasi ---
const n = (id, href) => setDoc(doc(B, "notifications", id), { to: "pabrikP", t: "x", d: "y", at: "z", ...(href !== undefined ? { href } : {}) });
await t("notifikasi tautan situs luar ditolak", n("n1", "https://evil.example"), false);
await t("notifikasi tautan //domain ditolak", n("n2", "//evil.example"), false);
await t("notifikasi tautan internal lolos", n("n3", "/pesanan-masuk/detail?id=O1"), true);
await t("notifikasi tanpa tautan lolos", n("n4"), true);

await env.cleanup();
console.log(`\n${pass} lolos, ${fail} gagal`);
process.exit(fail ? 1 : 0);
