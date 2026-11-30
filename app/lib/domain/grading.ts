/**
 * Klasifikasi Grade A/B (aturan pilot demo). Semua ambang ada di GRADE_RULES: ubah di sini saja.
 * Grade C, D, dan E tidak dihitung otomatis: lot yang gagal B dinilai ulang sebagai Grade C, D, atau E (Perca gratis).
 */
export const GRADE_RULES = {
  A: { usablePct: 95, pieceCm: 50, rollM: 2, widthPct: 80 },
  B: { usablePct: 80, pieceCm: 25, rollM: 0.5, widthPct: 50 },
} as const;

/** Hasil ukur lot. Bidang potongan = bidang utuh terbesar yang bisa dipotong, bukan jumlah potongan kecil. */
export type GradeMeasure = {
  shape?: "potongan" | "gulungan";
  /** luas layak pakai / luas total yang diperiksa, persen (area cacat sudah dikeluarkan) */
  usablePct?: number;
  /** potongan: bidang utuh terbesar, cm */
  pieceCm?: [number, number];
  /** gulungan: panjang kain utuh (m) dan lebar efektif (% lebar asli) */
  rollM?: number;
  widthPct?: number;
  /** cacat di dalam bidang pakai: "bersih", hanya "tepi" (boleh dipotong), atau "lokal" (dihindari saat potong) */
  defect?: "bersih" | "tepi" | "lokal";
  /** jamur, kontaminasi, atau bau menyengat */
  hazard?: boolean;
};

export type GradeResult = "A" | "B" | "connect" | "tahan" | "belum";
export type GradeAssessment = { result: GradeResult; label: string; reason: string };

export const GRADE_RESULT_LABEL: Record<GradeResult, string> = {
  A: "Grade A",
  B: "Grade B",
  connect: "Masuk Perca gratis, perlu penilaian grade",
  tahan: "Tahan untuk pemeriksaan",
  belum: "Belum dinilai",
};

const n = (v: number) => v.toLocaleString("id-ID");

export function assessGrade(m: GradeMeasure | undefined): GradeAssessment {
  const out = (result: GradeResult, reason: string) => ({ result, label: GRADE_RESULT_LABEL[result], reason });
  if (m?.hazard) return out("tahan", "ada jamur, kontaminasi, atau bau menyengat");

  const piece = m?.shape === "potongan" && m.pieceCm;
  const roll = m?.shape === "gulungan" && m.rollM != null && m.widthPct != null;
  if (!m || m.usablePct == null || !m.defect || (!piece && !roll)) return out("belum", "data pengukuran belum lengkap");

  const size = piece
    ? `potongan ${n(piece[0])} × ${n(piece[1])} cm`
    : `gulungan ${n(m.rollM!)} m, lebar efektif ${n(m.widthPct!)}%`;
  const fits = (r: (typeof GRADE_RULES)["A" | "B"]) =>
    m.usablePct! >= r.usablePct &&
    (piece ? Math.min(...piece) >= r.pieceCm : m.rollM! >= r.rollM && m.widthPct! >= r.widthPct);

  if (m.defect !== "lokal" && fits(GRADE_RULES.A)) return out("A", `${size}, ${n(m.usablePct)}% layak pakai`);
  if (fits(GRADE_RULES.B)) return out("B", `${size}, ${n(m.usablePct)}% layak pakai`);
  return out("connect", `${size}, ${n(m.usablePct)}% layak pakai, di bawah batas Grade B`);
}

/** Teks singkat untuk UI, mis. "Grade B · potongan 35 × 35 cm, 100% layak pakai". */
export const gradeLine = (a: GradeAssessment) => `${a.label} · ${a.reason}`;
