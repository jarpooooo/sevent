// Jalankan: node --experimental-strip-types --test app/lib/domain/grading.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { assessGrade } from "./grading.ts";
import { LOTS } from "../data/seed/lots.ts";

const CASES = [
  ["Offcut denim 60 × 60 cm, 97%, cacat di tepi", { shape: "potongan", pieceCm: [60, 60], usablePct: 97, defect: "tepi" }, "A"],
  ["Offcut katun bersih 35 × 35 cm", { shape: "potongan", pieceCm: [35, 35], usablePct: 100, defect: "bersih" }, "B"],
  ["Gulungan 2 m, lebar 80%, 95% (batas A)", { shape: "gulungan", rollM: 2, widthPct: 80, usablePct: 95, defect: "bersih" }, "A"],
  ["Gulungan 1,2 m, lebar 80%, 92%", { shape: "gulungan", rollM: 1.2, widthPct: 80, usablePct: 92, defect: "bersih" }, "B"],
  ["Potongan 80%, bidang 25 × 25 cm (batas B)", { shape: "potongan", pieceCm: [25, 25], usablePct: 80, defect: "lokal" }, "B"],
  ["Lot 79% layak pakai", { shape: "potongan", pieceCm: [40, 40], usablePct: 79, defect: "lokal" }, "connect"],
  ["Lot berjamur", { shape: "potongan", pieceCm: [60, 60], usablePct: 97, defect: "bersih", hazard: true }, "tahan"],
  ["Lot tanpa data dimensi", { shape: "potongan", usablePct: 90, defect: "bersih" }, "belum"],
];

for (const [name, m, want] of CASES) {
  test(name, () => {
    const a = assessGrade(m);
    assert.equal(a.result, want, a.reason);
    console.log(`  ${name} -> ${a.label} · ${a.reason}`);
  });
}

test("cacat lokal tidak boleh Grade A walau ukuran dan luas memenuhi", () => {
  assert.equal(assessGrade({ shape: "potongan", pieceCm: [60, 60], usablePct: 98, defect: "lokal" }).result, "B");
});

test("tanpa data sama sekali: Belum dinilai", () => assert.equal(assessGrade(undefined).result, "belum"));

test("grade lot contoh A/B sesuai hasil pengukurannya", () => {
  for (const l of LOTS.filter((l) => l.grade === "A" || l.grade === "B")) {
    assert.equal(assessGrade(l.measure).result, l.grade, l.slug);
  }
});
