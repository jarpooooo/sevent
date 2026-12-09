// Uji firestore.rules di emulator: serangan harus ditolak, alur sah harus lolos.
import fs from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc, writeBatch, increment } from "firebase/firestore";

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

// --- notifikasi ---
const n = (id, href) => setDoc(doc(B, "notifications", id), { to: "pabrikP", t: "x", d: "y", at: "z", ...(href !== undefined ? { href } : {}) });
await t("notifikasi tautan situs luar ditolak", n("n1", "https://evil.example"), false);
await t("notifikasi tautan //domain ditolak", n("n2", "//evil.example"), false);
await t("notifikasi tautan internal lolos", n("n3", "/pesanan-masuk/detail?id=O1"), true);
await t("notifikasi tanpa tautan lolos", n("n4"), true);

await env.cleanup();
console.log(`\n${pass} lolos, ${fail} gagal`);
process.exit(fail ? 1 : 0);
