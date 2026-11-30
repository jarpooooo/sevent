"use client";

import { AnimatePresence, animate, m as motion, useMotionValue, useTransform } from "motion/react";
import { useSafeReducedMotion } from "../../../components/motion/useSafeReducedMotion";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import MosaicLoop from "../../../components/mosaic/MosaicLoop";
import { Icon } from "../../../components/ui/icons";
import { GRADE_HELP, GRADES, type Grade } from "../../../lib/domain/types";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Angka menghitung ke nilai baru, supaya perubahan kg dan daerah terbaca sebagai sebab-akibat. */
function Counter({
  value,
  format,
  empty = "-",
}: {
  value: number | null;
  format: (n: number) => string;
  empty?: string;
}) {
  const reduce = useSafeReducedMotion();
  const mv = useMotionValue(value ?? 0);
  const text = useTransform(mv, (v) => format(Math.round(v)));
  useEffect(() => {
    if (value === null) return;
    const c = animate(mv, value, { duration: reduce ? 0 : 0.6, ease: EASE });
    return () => c.stop();
  }, [value, mv, reduce]);
  if (value === null) return <>{empty}</>;
  return <motion.span>{text}</motion.span>;
}

/**
 * Demo beli untuk UMKM. Wilayah = kabupaten/kota; pilot awal Bantul.
 * Angka lot dan harga di bawah ADALAH CONTOH DEMO (bukan harga pasar) dan diberi label di UI.
 */
type Region = { name: string; open: boolean };

/** Harga per kg contoh demo menurut grade. Grade C sampai E gratis lewat Material Connect (Rp0). */
const GRADE_PRICE: Record<Grade, number> = { A: 9000, B: 6000, C: 0, D: 0, E: 0 }; // angka demo

/** Penjelasan singkat tiap grade di bawah pilihan. Grade E ikut Material Connect (gratis). */
const GRADE_NOTE: Record<Grade, string> = {
  A: GRADE_HELP.A,
  B: GRADE_HELP.B,
  C: GRADE_HELP.C,
  D: GRADE_HELP.D,
  E: "Sisa paling rendah, ikut Material Connect gratis",
};

const REGIONS: Region[] = [
  { name: "Bantul", open: true },
  { name: "Sleman", open: false },
  { name: "Kota Yogyakarta", open: false },
  { name: "Kulon Progo", open: false },
  { name: "Gunungkidul", open: false },
];

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

export default function UmkmDemo() {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  // Bantul = satu-satunya daerah pilot, jadi dipilih dari awal supaya harga langsung terlihat
  const [query, setQuery] = useState(REGIONS[0]!.name);
  const [focused, setFocused] = useState(false);
  const [region, setRegion] = useState<Region | null>(REGIONS[0]!);
  const [kg, setKg] = useState(200);
  const [grade, setGrade] = useState<Grade>("A");

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REGIONS.filter((r) => r.name.toLowerCase().includes(q));
  }, [query]);

  const showList = focused && !region && matches.length > 0;
  const pct = ((kg - 10) / (500 - 10)) * 100;
  const f = Math.min(1.25, 0.3 + (0.7 * kg) / 200);

  const pick = (r: Region) => {
    if (!r.open) return;
    setRegion(r);
    setQuery(r.name);
    setFocused(false);
  };
  const reset = () => {
    setRegion(null);
    setQuery("");
    setFocused(true);
  };

  // Grade C sampai E gratis tanpa syarat daerah; harga Grade A dan B muncul setelah daerah dipilih
  const gratis = GRADE_PRICE[grade] === 0;
  const price = gratis ? 0 : region ? GRADE_PRICE[grade] : null;
  const cost = price === null ? null : kg * price;

  return (
    <section
      id="demo-umkm"
      aria-label="Demo beli untuk UMKM"
      className="mx-auto flex max-w-[1440px] flex-col gap-10 px-5 py-20 sm:px-10 md:py-[120px] lg:flex-row lg:gap-20"
    >
      <div className="w-full shrink-0 lg:w-[560px]">
        <h2 className="font-display text-[clamp(38px,5vw,56px)] leading-[1.04] tracking-[-0.03em]">
          Jahitanmu tetap jalan.
        </h2>
        <p className="mt-6 text-[16px] leading-6 text-text-muted">
          Simulasi biaya bahan untuk UMKM. Pilih daerah dan grade, lalu geser kebutuhan per bulan. Grade A dan B berbayar;
          perca Grade C, D, dan E disalurkan gratis (Rp0) lewat Material Connect dengan ongkir ditanggung pabrik.
        </p>

        <div className="mt-7 flex flex-wrap items-start gap-4">
        {/* Wilayah */}
        <div ref={wrapRef} className="relative w-full max-w-[280px]">
          <label htmlFor={`${listId}-in`} className="text-[14px] text-text-muted">
            Daerahmu (kabupaten/kota)
          </label>
          <div
            className={`mt-2 flex h-10 items-center gap-2 rounded-[2px] bg-card/75 px-3 ${
              focused ? "border-[1.5px] border-brand" : "border border-border-strong"
            }`}
          >
            <Icon name="search" size={16} className="shrink-0 text-text-muted" />
            <input
              id={`${listId}-in`}
              role="combobox"
              aria-expanded={showList}
              aria-controls={listId}
              aria-autocomplete="list"
              autoComplete="off"
              value={query}
              readOnly={!!region}
              placeholder="Mis. Bantul"
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={(e) => {
                if (!wrapRef.current?.contains(e.relatedTarget as Node)) setFocused(false);
              }}
              className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-text-placeholder"
            />
            {region && (
              <button type="button" onClick={reset} className="text-[13px] text-text-muted hover:text-text">
                Ganti
              </button>
            )}
          </div>

          <AnimatePresence>
          {showList && (
            <motion.ul
              id={listId}
              role="listbox"
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.22, ease: EASE } }}
              exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
              style={{ transformOrigin: "50% 0%" }}
              className="absolute left-0 top-[72px] z-10 w-full rounded-[2px] border border-border bg-card p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
            >
              {matches.map((r, i) => (
                <li key={r.name} role="option" aria-selected={false} aria-disabled={!r.open}>
                  <button
                    type="button"
                    disabled={!r.open}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(r)}
                    className={`flex h-[34px] w-full items-center justify-between rounded-[2px] px-2.5 text-left text-[14px] ${
                      r.open ? (i === 0 ? "bg-brand-soft" : "hover:bg-brand-soft") : "cursor-not-allowed text-text-placeholder"
                    }`}
                  >
                    <span>{r.name}</span>
                    <span className="text-[11px] font-medium">{r.open ? "Pilot" : "Belum dibuka"}</span>
                  </button>
                </li>
              ))}
            </motion.ul>
          )}
          </AnimatePresence>
        </div>

        {/* Grade */}
        <div className="w-[140px]">
          <label htmlFor={`${listId}-grade`} className="text-[14px] text-text-muted">
            Grade
          </label>
          <select
            id={`${listId}-grade`}
            value={grade}
            onChange={(e) => setGrade(e.target.value as Grade)}
            className="mt-2 h-10 w-full rounded-[2px] border border-border-strong bg-card/75 px-3 text-[14px] outline-none focus-visible:border-[1.5px] focus-visible:border-brand"
          >
            {GRADES.map((g) => (
              <option key={g} value={g}>
                Grade {g}
              </option>
            ))}
          </select>
        </div>
        </div>
        <p className="mt-2.5 max-w-[440px] text-[13px] leading-5 text-text-muted">Grade {grade}: {GRADE_NOTE[grade]}.</p>

        {/* Slider */}
        <div className="mt-7">
          <div className="flex justify-between text-[14px]">
            <label htmlFor={`${listId}-kg`} className="text-text-muted">
              Kebutuhan kain per bulan
            </label>
            <output htmlFor={`${listId}-kg`} className="font-medium">
              {kg} kg
            </output>
          </div>
          <div className="relative mt-3">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-[9.25px] h-[1.5px] bg-inverse"
              style={{ width: `${pct}%` }}
            />
            <input
              id={`${listId}-kg`}
              type="range"
              min={10}
              max={500}
              step={10}
              value={kg}
              onChange={(e) => setKg(Number(e.target.value))}
              className="range-demo relative"
            />
          </div>
        </div>

        {/* Tabel */}
        <dl className="mt-7 border-y border-border [&>div]:flex [&>div]:items-center [&>div]:justify-between [&>div]:gap-4 [&>div]:py-4 [&>div+div]:border-t [&>div+div]:border-border">
          <div>
            <dt className="text-[14px] text-text-muted">{gratis ? "Harga" : "Harga perkiraan"}</dt>
            <dd className="font-display text-[22px] tabular-nums md:text-[24px]">
              {gratis ? "Gratis" : <Counter value={price} format={(n) => `${rupiah(n)} / kg`} empty="Rp - / kg" />}
            </dd>
          </div>
          <div>
            <dt className="text-[14px] text-text-muted">
              Perkiraan biaya ({kg} kg × {gratis ? "Rp0" : price ? rupiah(price) : "harga"})
            </dt>
            <dd className="font-display text-[22px] tabular-nums md:text-[24px]">
              {gratis ? "Rp0" : <Counter value={cost} format={rupiah} />}
            </dd>
          </div>
        </dl>

        <div className="mt-7">
          <Link
            href="/masuk"
            className="inline-flex items-center bg-brand px-[22px] py-[17px] text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
          >
            Daftar sebagai UMKM
          </Link>
        </div>
        <p className="mt-6 text-[14px] leading-[1.45] text-text-muted">
          {gratis
            ? "Grade C sampai E disalurkan gratis lewat Material Connect: material Rp0, ongkir ditanggung pabrik. Bukan penawaran."
            : region
              ? "Angka contoh untuk demo, bukan harga pasar. Biaya = kebutuhan × harga per kg."
              : "Pilih daerah untuk melihat harga. Angka contoh demo, bukan penawaran."}
        </p>
      </div>

      {/* Foto + penanda kebutuhan */}
      <div className="relative min-h-[360px] flex-1 overflow-hidden rounded-[2px] lg:min-h-[560px]">
        <Image
          src="/images/umkm.webp"
          alt="Meja potong penjahit berisi kain dan pola"
          fill
          sizes="(min-width: 1024px) 700px, 100vw"
          className="object-cover"
        />
        {/* Mosaik pelan yang berulang tanpa henti; frekuensi gerak dikurangi (slow) supaya tidak ramai */}
        <MosaicLoop cols={7} rows={6} seed={31} slow={3} line={1} className="absolute inset-0 hidden sm:block" />
        <MosaicLoop cols={4} rows={4} seed={32} slow={3} line={1} className="absolute inset-0 sm:hidden" />
        <AnimatePresence>
          {region && (
            <motion.div
              key="penanda"
              aria-hidden="true"
              className="absolute left-[23.6%] top-[32.5%] border border-dashed border-on-dark"
              initial={{ opacity: 0, width: "0%", height: "0%" }}
              animate={{
                opacity: 1,
                width: `${52.7 * f}%`,
                height: `${58 * f}%`,
                transition: { type: "spring", stiffness: 170, damping: 26 },
              }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
            >
              <span className="absolute -top-[26px] left-0 whitespace-nowrap bg-card/90 px-2.5 py-1 text-[12px] md:text-[13px]">
                {region.name}, {kg} kg
              </span>
              {[
                [100, 38],
                [52, 78],
                [90, 74],
              ].map(([x, y], i) => (
                <motion.span
                  key={i}
                  className="absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-on-dark bg-inverse"
                  style={{ left: `${x}%`, top: `${y}%` }}
                  initial={{ scale: 0.75, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1, transition: { delay: 0.25 + i * 0.08, ease: EASE, duration: 0.28 } }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
