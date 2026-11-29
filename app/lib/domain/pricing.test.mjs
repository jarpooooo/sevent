// Jalankan: node --experimental-strip-types --test app/lib/domain/pricing.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { quote } from "./pricing.ts";

const lot = { model: "tetap", price: 4000, moq: 5, stock: 20, unit: "kg" };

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
