// Jalankan: node --experimental-strip-types --test app/lib/domain/commerce.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { productBlock, salesOf, stockLeft, summarize, umkmCommission } from "./commerce.ts";

const ws = [{ id: "w1", ownerId: "me", title: "Tote" }, { id: "w2", ownerId: "lain", title: "Lain" }];
const tk = (workshopId, status, amount, paidAt = "2026-11-10T03:00:00.000Z") => ({ code: `T-${workshopId}-${status}-${amount}`, workshopId, status, amount, qty: 1, name: "A", email: "a@a", createdAt: paidAt, paidAt });
const od = (status, amount, sellerId = "me") => ({ id: `O-${status}-${amount}-${sellerId}`, sellerId, status, amount, qty: 2, unit: "pcs", title: "Pouch", name: "B", email: "b@b", createdAt: "2026-11-12T03:00:00.000Z", paidAt: "2026-11-12T03:00:00.000Z" });

test("salesOf hanya transaksi berhasil milik UMKM", () => {
  const sales = salesOf("me", ws, [tk("w1", "lunas", 75000), tk("w1", "dikonfirmasi", 75000), tk("w1", "menunggu", 75000), tk("w1", "terdaftar", 0), tk("w1", "dibatalkan", 75000), tk("w2", "lunas", 50000)], [od("lunas", 40000), od("dikirim", 20000), od("menunggu", 99000), od("lunas", 10000, "lain")]);
  assert.equal(sales.length, 4);
  assert.deepEqual(sales.map((s) => s.kind), ["produk", "produk", "workshop", "workshop"]); // terbaru dulu
  const sum = summarize(sales);
  assert.equal(sum.omzet, 210000);
  assert.equal(sum.komisi, 10500); // 5%
  assert.equal(sum.bersih, 199500);
  assert.equal(sum.count, 4);
});

test("komisi 5% dibulatkan ke rupiah", () => {
  assert.equal(umkmCommission(33333), 1667);
});

test("productBlock dan stockLeft", () => {
  const p = { id: "p1", status: "aktif", stock: 5 };
  const orders = [{ productId: "p1", status: "menunggu", qty: 2 }, { productId: "p1", status: "dibatalkan", qty: 3 }];
  const u = { role: "pengguna", verified: true };
  const addr = "Jl. Contoh No. 1, Bantul";
  assert.equal(stockLeft(p, orders), 3);
  assert.equal(productBlock(p, orders, null, 1, addr), "masuk");
  assert.equal(productBlock(p, orders, { ...u, role: "umkm" }, 1, addr), "peran");
  assert.equal(productBlock(p, orders, { ...u, verified: false }, 1, addr), "verifikasi");
  assert.equal(productBlock({ ...p, status: "nonaktif" }, orders, u, 1, addr), "nonaktif");
  assert.equal(productBlock(p, orders, u, 4, addr), "jumlah");
  assert.equal(productBlock(p, orders, u, 3, "pendek"), "alamat");
  assert.equal(productBlock(p, orders, u, 3, addr), null);
  assert.equal(productBlock({ ...p, stock: 2 }, orders, u, 1, addr), "habis");
});
