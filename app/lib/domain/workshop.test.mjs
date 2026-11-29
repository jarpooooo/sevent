// Jalankan: node --experimental-strip-types --test app/lib/domain/workshop.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { bookingBlock, seatsLeft, ticketCode, workshopErrors } from "./workshop.ts";

const ws = { id: "w1", status: "buka", date: "2026-12-10", quota: 2 };
const t = (userId, status = "lunas") => ({ workshopId: "w1", userId, status });
const user = { id: "u1", role: "pengguna", verified: true };
const today = "2026-11-29";

test("bookingBlock", () => {
  assert.equal(bookingBlock(ws, [], null, today), "masuk");
  assert.equal(bookingBlock(ws, [], { ...user, role: "umkm" }, today), "peran");
  assert.equal(bookingBlock(ws, [], { ...user, verified: false }, today), "verifikasi");
  assert.equal(bookingBlock(ws, [t("u1")], { ...user, verified: false }, today), "terdaftar");
  assert.equal(bookingBlock({ ...ws, status: "tutup" }, [], user, today), "tutup");
  assert.equal(bookingBlock(ws, [], user, "2026-12-11"), "lewat");
  assert.equal(bookingBlock(ws, [t("a"), t("b")], user, today), "penuh");
  // tiket batal tidak memakai kuota dan tidak dihitung sebagai terdaftar
  assert.equal(bookingBlock(ws, [t("a"), t("u1", "dibatalkan")], user, today), null);
  assert.equal(seatsLeft(ws, [t("a"), t("b", "dibatalkan")]), 1);
});

test("ticketCode unik dan berformat", () => {
  const at = new Date(2026, 10, 29);
  let i = 0;
  const seq = [0, 0, 0, 0, 0, 0, 0, 0.99]; // percobaan pertama bentrok, kedua beda
  const code = ticketCode(at, new Set(["WS-20261129-AAAA"]), () => seq[i++] ?? 0);
  assert.match(code, /^WS-20261129-[A-Z2-9]{4}$/);
  assert.notEqual(code, "WS-20261129-AAAA");
});

test("workshopErrors", () => {
  const ok = { title: "Membuat tote bag", description: "Belajar menjahit tote bag dari perca denim.", image: "", date: "2026-12-10", start: "09:00", end: "12:00", venue: "Studio", address: "Jl. Contoh No. 1, Bantul", quota: 10, price: 0, status: "buka" };
  assert.deepEqual(workshopErrors(ok), {});
  assert.ok(workshopErrors({ ...ok, end: "08:00" }).time);
  assert.ok(workshopErrors({ ...ok, quota: 0 }).quota);
  assert.ok(workshopErrors({ ...ok, price: -1 }).price);
});
