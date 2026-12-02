// Jalankan: node --experimental-strip-types --test app/lib/domain/reviews.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { REVIEW_MAX, REVIEW_MIN, ratingSummary, reviewErrors } from "./reviews.ts";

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
