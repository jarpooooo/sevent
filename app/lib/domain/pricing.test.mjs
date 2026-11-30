// Jalankan: node --experimental-strip-types --test app/lib/domain/pricing.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { quote, unitPriceOf } from "./pricing.ts";
import { isMaterialConnect } from "./types.ts";

const lot = { category: "Cutting Offcuts", grade: "B", model: "tetap", price: 4000, moq: 5, stock: 20, unit: "kg" };

test("quote memvalidasi jumlah terhadap MOQ dan stok", () => {
  assert.equal(quote(lot, 10, "ambil").ok, true);
  assert.deepEqual(quote(lot, 4, "ambil").errors, ["Jumlah minimal 5 kg."]);
  assert.deepEqual(quote(lot, 21, "ambil").errors, ["Stok hanya 20 kg."]);
  assert.deepEqual(quote(lot, 2.5, "ambil").errors, ["Jumlah harus bilangan bulat."]);
  // stok di bawah MOQ: sisa stok boleh dibeli
  assert.equal(quote({ ...lot, stock: 3 }, 3, "ambil").ok, true);
  // stok habis: qty 0 tidak boleh lolos
  assert.deepEqual(quote({ ...lot, stock: 0 }, 0, "ambil").errors, ["Stok habis."]);
  // diantar pabrik sama gratisnya dengan ambil sendiri
  assert.equal(quote(lot, 10, "kirim").shipping, "Rp0");
});

test("Material Connect mencakup Grade C, D, dan E, gratis Rp0, dan dipesan lewat checkout dengan total Rp0", () => {
  const gradeC = { ...lot, grade: "C", price: 2500 };
  const gradeD = { ...lot, category: "Mixed Textile Scraps", grade: "D", price: 5500 };
  const gradeE = { ...lot, category: "Mixed Textile Scraps", grade: "E", price: 1000 };

  assert.equal(isMaterialConnect(lot), false);
  assert.equal(isMaterialConnect(gradeC), true);
  assert.equal(isMaterialConnect(gradeD), true);
  assert.equal(isMaterialConnect(gradeE), true);

  assert.equal(unitPriceOf(gradeC), 0);
  assert.equal(unitPriceOf(gradeD), 0);
  assert.equal(unitPriceOf(gradeE), 0);
  // dipesan lewat checkout seperti biasa, tetapi total Rp0 dan potongan marketplace 0
  for (const g of [gradeC, gradeD, gradeE]) {
    const q = quote(g, 10, "ambil");
    assert.equal(q.ok, true);
    assert.equal(q.subtotal, 0);
    assert.equal(q.marketplaceCut, 0);
  }
});
