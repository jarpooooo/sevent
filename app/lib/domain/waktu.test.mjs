import test from "node:test";
import assert from "node:assert/strict";
import { waktu } from "../format.ts";

test("waktu menulis tanggal dan jam WIB", () => {
  assert.equal(waktu("2026-12-09T07:35:00.000Z"), "9 Des 2026, 14.35 WIB");
  assert.equal(waktu("2026-12-09T17:05:00.000Z"), "10 Des 2026, 00.05 WIB");
});

test("waktu kosong atau tidak valid menjadi tanda hubung", () => {
  assert.equal(waktu(undefined), "-");
  assert.equal(waktu(""), "-");
  assert.equal(waktu("bukan tanggal"), "-");
});
