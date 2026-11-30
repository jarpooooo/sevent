import Link from "next/link";
import { GRADE_RULES } from "../../../lib/domain/grading";
import { type Grade, GRADES } from "../../../lib/domain/types";

const n = (v: number) => v.toLocaleString("id-ID");
const nb = (s: string) => s.replace(/ (?=×|cm\b|m\b)|(?<=×) /g, "\u00a0"); // jangan putus "50 × 50 cm" di tengah

const TITLE: Record<Grade, string> = {
  A: "Siap potong, kondisi mendekati baru",
  B: "Layak pakai, dengan batas ukuran atau cacat minor",
  C: "Perca yang masih bisa langsung dijahit",
  D: "Perca yang perlu diolah dulu",
  E: "Potongan mikro dan majun untuk isian dan daur ulang",
};

const CACAT = {
  A: "Tanpa lubang, sobekan, atau noda di bidang pakai. Cacat di tepi boleh dipotong.",
  B: "Noda kecil, lubang, atau sobekan boleh ada bila bisa dihindari saat memotong.",
};

function specs(g: Grade): [string, string][] {
  // C-E tidak punya ambang ukur: cukup arti singkatnya di bawah judul
  if (g !== "A" && g !== "B") return [];
  const r = GRADE_RULES[g];
  return [
    ["Layak pakai", `minimal ${r.usablePct}% luas kain`],
    ["Potongan", nb(`bidang utuh minimal ${r.pieceCm} × ${r.pieceCm} cm`)],
    ["Sisa gulungan", nb(`panjang minimal ${n(r.rollM)} m, lebar efektif minimal ${r.widthPct}%`)],
    ["Cacat", CACAT[g]],
  ];
}

export default function GradeKain() {
  return (
    <section aria-labelledby="grade-kain" className="mx-auto max-w-[1440px] px-5 pb-20 pt-6 sm:px-10 md:pb-[120px] md:pt-10">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-end">
        <h2 id="grade-kain" className="font-display text-balance text-[clamp(34px,4.9vw,56px)] leading-[1.04] tracking-[-0.03em]">
          Arti setiap grade kain.
        </h2>
        <p className="text-[15px] leading-[22px] text-text-muted">
          Grade A dan B dijual lewat harga tetap regional. Kain di bawah batas Grade B dinilai tim Material Connect
          sebagai Grade C, D, atau E dan disalurkan gratis.
        </p>
      </div>

      <ol className="mt-10 border-t border-divider md:mt-12">
        {GRADES.map((g) => {
          const jual = g === "A" || g === "B";
          return (
            <li
              key={g}
              className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-5 gap-y-4 border-b border-line py-7 sm:grid-cols-[88px_minmax(0,1fr)] lg:grid-cols-[120px_minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-10"
            >
              <span aria-hidden="true" className={`font-display text-[clamp(48px,6vw,80px)] leading-[0.85] tracking-[-0.04em] ${jual ? "text-brand" : "text-text"}`}>
                {g}
              </span>

              <div className="min-w-0">
                <h3 className="font-display text-[clamp(22px,2vw,28px)] leading-[1.15] tracking-[-0.02em]">
                  <span className="sr-only">Grade {g}: </span>
                  {TITLE[g]}
                </h3>
                <p className="mt-2 text-[14px] text-text-muted">
                  {jual ? "Harga tetap regional. " : "Material Connect, gratis Rp0. "}
                  {jual && (
                    <Link
                      href={`/katalog?grade=${g}`}
                      className="rounded-[2px] font-medium text-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      Lihat lot Grade {g}
                    </Link>
                  )}
                </p>
              </div>

              {jual && (
                <dl className="col-span-2 grid gap-x-6 gap-y-2 sm:col-start-2 sm:col-span-1 sm:grid-cols-[120px_minmax(0,1fr)] lg:col-start-3">
                  {specs(g).map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-[13px] leading-[21px] text-text-muted">{k}</dt>
                      <dd className="text-[15px] leading-[21px] font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
