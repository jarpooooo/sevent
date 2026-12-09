// Jalankan: node --experimental-strip-types --test app/lib/domain/reviews.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { editPatch, REPLY_MAX, replyErrors, REVIEW_MAX, REVIEW_MIN, ratingSummary, reviewErrors } from "./reviews.ts";

test("ulasan valid lolos", () => {
  assert.equal(reviewErrors(5, "a".repeat(REVIEW_MIN)), null);
});
test("bintang di luar 1 sampai 5 ditolak", () => {
  assert.ok(reviewErrors(0, "a".repeat(REVIEW_MIN)));
  assert.ok(reviewErrors(6, "a".repeat(REVIEW_MIN)));
});
test("teks terlalu pendek atau panjang ditolak", () => {
  assert.ok(reviewErrors(4, "a".repeat(REVIEW_MIN - 1)));
  assert.ok(reviewErrors(4, "a".repeat(REVIEW_MAX + 1)));
});
test("ringkasan bintang menghitung rata-rata", () => {
  const s = ratingSummary([{ rating: 5 }, { rating: 3 }]);
  assert.equal(s.total, 2);
  assert.equal(s.average, 4);
});

test("ubah ulasan: versi lama masuk riwayat, bukan hilang", () => {
  const r = { rating: 2, text: "awal yang kurang", createdAt: "2026-12-01T00:00:00.000Z" };
  const p1 = editPatch(r, { rating: 4, text: "  setelah dibalas penjual  " }, "2026-12-02T00:00:00.000Z");
  assert.deepEqual(p1, { rating: 4, text: "setelah dibalas penjual", editedAt: "2026-12-02T00:00:00.000Z", history: [{ rating: 2, text: "awal yang kurang", at: "2026-12-01T00:00:00.000Z" }] });
  // ubah kedua: cap waktu versi lama memakai editedAt sebelumnya
  const p2 = editPatch({ ...r, ...p1 }, { rating: 5, text: "ketiga kalinya" }, "2026-12-03T00:00:00.000Z");
  assert.equal(p2.history.length, 2);
  assert.deepEqual(p2.history[1], { rating: 4, text: "setelah dibalas penjual", at: "2026-12-02T00:00:00.000Z" });
});
test("ubah balasan: tanpa rating di versi lama", () => {
  const p = editPatch({ text: "a", createdAt: "x" }, { text: "b" }, "y");
  assert.deepEqual(p, { text: "b", editedAt: "y", history: [{ text: "a", at: "x" }] });
});
test("balasan kosong atau terlalu panjang ditolak", () => {
  assert.ok(replyErrors("   "));
  assert.ok(replyErrors("a".repeat(REPLY_MAX + 1)));
  assert.equal(replyErrors("oke"), null);
});
