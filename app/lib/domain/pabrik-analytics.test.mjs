// Jalankan: node --experimental-strip-types --test app/lib/domain/pabrik-analytics.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildDailyHistogram,
  buildWeeklyHistogram,
  orderToLedgerRecord,
} from "./pabrik-analytics.ts";

const NOW = new Date("2026-11-30T10:00:00.000Z");
const daysAgo = (d) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

test("orderToLedgerRecord memaksa Material Connect (Grade C, D, E) bernilai Rp0 dan keluar dari omzet", () => {
  const paidB = orderToLedgerRecord(
    { id: "KN-1", slug: "offcut-denim-polos", code: "DM-024", title: "Offcut denim", unit: "kg", qty: 50, price: 4000, pickup: "ambil", status: 4, createdAt: daysAgo(1), paidAt: daysAgo(1), model: "tetap", category: "Cutting Offcuts" },
    { category: "Cutting Offcuts", grade: "B" },
  );
  const mcC = orderToLedgerRecord(
    { id: "KN-2", slug: "perca-rayon-polos", code: "PR-007", title: "Perca rayon", unit: "kg", qty: 50, price: 2500, pickup: "kirim", status: 4, createdAt: daysAgo(1), paidAt: daysAgo(1), model: "tetap", category: "Cutting Offcuts" },
    { category: "Cutting Offcuts", grade: "C" },
  );
  const mcE = orderToLedgerRecord(
    { id: "KN-3", slug: "serpihan-perca-mikro-majun", code: "PM-003", title: "Serpihan mikro", unit: "kg", qty: 30, price: 0, pickup: "kirim", status: 4, createdAt: daysAgo(1), paidAt: daysAgo(1), model: "tetap", category: "Mixed Textile Scraps" },
    { category: "Mixed Textile Scraps", grade: "E" },
  );

  assert.equal(paidB.total, 200_000);
  assert.equal(mcC.total, 0);
  assert.equal(mcE.total, 0);

  const daily = buildDailyHistogram([paidB, mcC, mcE], NOW, 7);
  assert.equal(daily.totalValue, 200_000);
  assert.equal(daily.paidOrderCount, 1);
  assert.equal(daily.commission2Pct, 4_000);
  assert.equal(daily.factoryNet, 196_000);
});

test("buildWeeklyHistogram dan buildDailyHistogram mengelompokkan pesanan, status menunggu, dan kategori teratas", () => {
  const records = [
    { id: "KN-A", slug: "sisa-gulungan-polyester", title: "Sisa gulungan polyester", category: "End-of-roll", grade: "A", qty: 100, unit: "kg", unitPrice: 9000, total: 900_000, status: 5, createdAt: daysAgo(10), paidAt: daysAgo(10) },
    { id: "KN-B", slug: "offcut-denim-polos", title: "Offcut denim polos", category: "Cutting Offcuts", grade: "B", qty: 50, unit: "kg", unitPrice: 4000, total: 200_000, status: 2, createdAt: daysAgo(0), paidAt: daysAgo(0) },
    { id: "KN-UNPAID", slug: "offcut-denim-polos", title: "Belum dibayar", category: "Cutting Offcuts", grade: "B", qty: 40, unit: "kg", unitPrice: 4000, total: 160_000, status: 0, createdAt: daysAgo(0) },
  ];

  const weekly = buildWeeklyHistogram(records, NOW, 8);
  assert.equal(weekly.buckets.length, 8);
  assert.equal(weekly.totalValue, 1_100_000);
  assert.equal(weekly.paidOrderCount, 2);
  assert.equal(weekly.pendingCount, 1);
  assert.equal(weekly.pendingValue, 200_000);
  assert.equal(weekly.commission2Pct, 22_000);
  assert.equal(weekly.topSeries?.key, "End-of-roll");
  assert.equal(weekly.buckets[7].label, "Minggu ini");
  assert.equal(weekly.buckets[7].tiles[0].href, "/pesanan-masuk/detail?id=KN-B");

  const daily = buildDailyHistogram(records, NOW, 7);
  assert.equal(daily.buckets.length, 7);
  assert.equal(daily.totalValue, 200_000);
  assert.equal(daily.buckets[6].label, "Hari ini");
});
