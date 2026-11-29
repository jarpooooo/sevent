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
  assert.equal(quote(lot, 10, "kirim").shipping, "dihitung-kemudian");
});

test("Material Connect mencakup Grade C, D, dan E, gratis Rp0, dan ditolak dari checkout berbayar", () => {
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
  assert.equal(quote(gradeC, 10, "ambil").ok, false);
  assert.equal(quote(gradeD, 10, "kirim").ok, false);
  assert.equal(quote(gradeE, 10, "ambil").ok, false);
});
