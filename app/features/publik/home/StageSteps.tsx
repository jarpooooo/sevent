"use client";

import {
  AnimatePresence,
  m as motion,
  useInView,
  type Variants,
} from "motion/react";
import { useSafeReducedMotion } from "../../../components/motion/useSafeReducedMotion";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

// Detik per tahap sebelum geser otomatis ke tahap berikutnya
const COUNTDOWN_S = 7;

type Card = {
  title: string;
  body: string;
  label: string;
  chart?: { color: "teal" | "ochre"; heights: number[] }[];
};

type Step = {
  stepper: string;
  word: string;
  note: string;
  image: string;
  cards: Card[];
  /** Tombol di sudut kanan bawah gambar; hanya tahap yang punya tujuan halaman. */
  cta?: { label: string; href: string };
};

const STEPS: Step[] = [
  {
    stepper: "Pilah di pabrik",
    word: "Pilah",
    note: "Pabrik memilah sisa produksi sejak awal.",
    image: "/images/stage-2.webp",
    cards: [
      {
        title: "Grade A dan B",
        body: "Kain mendekati baru atau cacat minor dijual murah di jalur bahan pilihan.",
        label: "Katalog bahan pabrik",
        chart: [{ color: "teal", heights: [40, 40, 40, 40, 40] }],
      },
      {
        title: "Grade C, D, dan E",
        body: "Perca, potongan campuran, dan serpihan mikro disalurkan lewat jalur perca gratis (Rp0) dan diantar pabrik.",
        label: "Perca gratis",
        chart: [{ color: "ochre", heights: [24, 34, 44, 54, 64] }],
      },
    ],
  },
  {
    stepper: "Salurkan ke UMKM",
    word: "Salurkan",
    note: "Beli sebagian lot sesuai kapasitas produksi, dengan pemeriksaan EXIM sebelum barang keluar.",
    image: "/images/stage-4.webp",
    cta: { label: "Lihat alur kerja", href: "/alur-kerja" },
    cards: [
      {
        title: "Asal kain dan dokumennya jelas.",
        body: "Pabrik menyiapkan bukti foto, catatan stok, serta pemeriksaan EXIM dan 3 dokumen keluar gudang.",
        label: "Dokumen keluar gudang",
      },
    ],
  },
  {
    stepper: "Olah lewat workshop",
    word: "Olah",
    note: "UMKM membuka kelas menjahit dan patchwork, jadi bahan ikut diolah bersama warga.",
    image: "/images/stage-1.webp",
    cta: { label: "Baca kisah Tukik", href: "/tentang" },
    cards: [
      {
        title: "Kelas mengolah limbah.",
        body: "Peserta umum mendaftar workshop offline, membayar lewat Midtrans (virtual account, QRIS, e-wallet), dan langsung mendapat tiket digital.",
        label: "Jadwal, tiket, dan peserta",
      },
    ],
  },
  {
    stepper: "Pasarkan karya",
    word: "Pasarkan",
    note: "Produk olahan limbah dijual langsung ke masyarakat, dengan laporan penghasilan UMKM.",
    image: "/images/stage-5.webp",
    cta: { label: "Masuk atau daftar", href: "/masuk" },
    cards: [
      {
        title: "Etalase dan rekap omzet.",
        body: "Pendapatan dari workshop dan produk tercatat di dashboard UMKM, bersama invoice dan laporan penghasilannya.",
        label: "Rekap penghasilan UMKM",
      },
    ],
  },
];

const BAR = { teal: "var(--color-brand)", ochre: "var(--color-accent)" } as const;
const EASE = [0.16, 1, 0.3, 1] as const;

/** Transisi murni GPU (opacity + transform) agar mulus di desktop, tablet, dan ponsel tanpa repaint clip-path. */
const layerVariants: Variants = {
  enter: (d: { dir: number; reduce: boolean }) =>
    d.reduce ? { opacity: 0 } : { opacity: 0, y: d.dir > 0 ? 18 : -18 },
  center: (d: { dir: number; reduce: boolean }) => ({
    opacity: 1,
    y: 0,
    transition: { duration: d.reduce ? 0.2 : 0.42, ease: EASE },
  }),
  exit: (d: { dir: number; reduce: boolean }) => ({
    opacity: 0,
    transition: { duration: d.reduce ? 0.15 : 0.28, ease: "easeOut" },
  }),
};

function Layer({ s, reduce }: { s: Step; reduce: boolean }) {
  return (
    <>
      <motion.div
        className="absolute inset-0"
        initial={reduce ? false : { scale: 1.03 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.7, ease: EASE }}
      >
        <Image
          src={s.image}
          alt=""
          fill
          sizes="(min-width: 1920px) 1800px, (min-width: 1440px) 1360px, 100vw"
          className="object-cover"
        />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/10 via-55% to-black/60" />

      {s.cards.length > 0 && (
        <div className="absolute inset-x-3 top-3 flex flex-col gap-2 md:inset-x-auto md:right-8 md:top-11 md:flex-row md:gap-5">
          {s.cards.map((c, i) => (
            <motion.article
              key={c.title}
              className="rounded-[2px] bg-card/[0.93] p-4 md:w-[380px] md:p-7"
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: EASE, delay: reduce ? 0 : 0.12 + i * 0.06 }}
            >
              {c.chart && (
                <div className="mb-3 hidden h-16 items-end gap-2 md:flex" aria-hidden="true">
                  {c.chart.flatMap((g) =>
                    g.heights.map((h, k) => (
                      <motion.span
                        key={`${g.color}${k}`}
                        className="w-[18px] rounded-[3px]"
                        style={{ backgroundColor: BAR[g.color], transformOrigin: "50% 100%", height: h }}
                        initial={reduce ? false : { scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: 0.42, ease: EASE, delay: reduce ? 0 : 0.22 + i * 0.06 + k * 0.03 }}
                      />
                    )),
                  )}
                </div>
              )}
              <h3 className="font-display text-[clamp(20px,2.1vw,30px)] leading-tight tracking-[-0.03em]">
                {c.title}
              </h3>
              <p
                className={`mt-2 text-[13px] leading-[1.5] text-text-soft md:mt-3.5 md:text-[15px] ${
                  s.cards.length > 1 ? "hidden sm:block" : ""
                }`}
              >
                {c.body}
              </p>
              <p className="mt-2 text-[13px] font-medium md:mt-3.5 md:text-[14px]">{c.label}</p>
            </motion.article>
          ))}
        </div>
      )}

      <div className="absolute bottom-[calc(var(--w)*0.92+10px)] left-4 right-4 flex flex-col items-start gap-3 md:contents">
        {!s.cta && (
        <motion.p
          className="text-[13px] leading-5 text-on-dark md:absolute md:bottom-[88px] md:right-8 md:w-[300px] md:text-[14px]"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, delay: reduce ? 0 : 0.2 }}
        >
          {s.note}
        </motion.p>
        )}
        {s.cta && (
          <motion.div
            className="md:absolute md:bottom-[28px] md:right-8"
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE, delay: reduce ? 0 : 0.22 }}
          >
            <Link
              href={s.cta.href}
              className="inline-block rounded-[2px] bg-brand px-8 py-[18px] text-[16px] font-medium leading-5 text-on-dark transition-colors hover:bg-brand-hover"
            >
              {s.cta.label}
            </Link>
          </motion.div>
        )}
      </div>

      {/* Kata besar: huruf naik dari topeng */}
      <p
        className="font-display absolute bottom-0 left-4 whitespace-nowrap leading-[0.95] tracking-[-0.05em] text-on-dark md:left-7"
        style={{ fontSize: "var(--w)" }}
      >
        <span className="sr-only">{s.word}</span>
        {s.word.split("").map((ch, i) => (
          <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.06em] align-bottom">
            <motion.span
              className="inline-block"
              initial={reduce ? false : { y: "105%" }}
              animate={{ y: "0%" }}
              transition={{ duration: 0.45, ease: EASE, delay: reduce ? 0 : 0.08 + i * 0.03 }}
            >
              {ch}
            </motion.span>
          </span>
        ))}
      </p>
    </>
  );
}

export default function StageSteps() {
  const wrapRef = useRef<HTMLElement>(null);
  const reduce = !!useSafeReducedMotion();
  const [{ step, dir }, setState] = useState({ step: 0, dir: 1 });
  const n = STEPS.length;

  // Slideshow biasa: ganti tahap hanya lewat klik pada daftar di bawah gambar
  const goTo = (i: number) =>
    setState((prev) => (prev.step === i ? prev : { step: i, dir: i > prev.step ? 1 : -1 }));

  // Hitung mundur habis: maju satu tahap, setelah tahap terakhir kembali ke awal
  const next = () => setState((prev) => ({ step: (prev.step + 1) % n, dir: 1 }));

  const visible = useInView(wrapRef, { margin: "-10% 0px -10% 0px" });
  const [hover, setHover] = useState(false);
  const [focusIn, setFocusIn] = useState(false);
  // Berhenti saat dihover mouse, difokus, di luar layar, atau pengunjung minta gerak dikurangi
  const running = visible && !hover && !focusIn && !reduce;
  // Bilah di dasar gambar: isinya penuh = tahap berikutnya muncul.
  const bar = (
    <div aria-hidden="true" className="absolute inset-x-0 bottom-0 z-10 h-[4px] bg-black/30">
      <span
        key={step}
        className="stage-countdown block h-full w-full origin-left bg-line"
        style={{
          animationDuration: `${COUNTDOWN_S}s`,
          animationPlayState: running ? "running" : "paused",
        }}
        onAnimationEnd={next}
      />
    </div>
  );
  const custom = { dir, reduce };

  return (
    <section
      ref={wrapRef}
      aria-label="Alur Kainara dari pabrik sampai produk"
      className="mx-auto flex max-w-page flex-col gap-6 px-4 py-16 md:gap-8 md:px-10 md:py-24"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHover(false);
      }}
      onFocus={() => setFocusIn(true)}
      onBlur={() => setFocusIn(false)}
    >
      <h2 className="font-display text-center text-[clamp(26px,3.4vw,44px)] leading-[1.1] tracking-[-0.025em]">
        Dari sisa pabrik sampai jadi karya.
      </h2>

      {/* Gambar tahap */}
      <div
        className="relative h-[560px] overflow-hidden rounded-[2px] bg-inverse md:h-[600px]"
        style={{ "--w": "clamp(84px, 12.4vw, 176px)" } as React.CSSProperties}
        aria-live="polite"
      >
        <AnimatePresence initial={false} custom={custom}>
          <motion.div
            key={step}
            className="absolute inset-0"
            custom={custom}
            variants={layerVariants}
            initial="enter"
            animate="center"
            exit="exit"
          >
            <Layer s={STEPS[step]} reduce={reduce} />
          </motion.div>
        </AnimatePresence>
        {!reduce && bar}
      </div>

      {/* Daftar tahap: klik untuk mengganti */}
      <div className="relative">
        {/* Desktop & tablet: garis progres GPU + baris label rapi tanpa tabrakan */}
        <div className="relative hidden md:block">
          <div className="relative h-[12px]">
            <div className="absolute inset-x-0 top-[6px] h-px bg-inverse/25" />
            <motion.span
              aria-hidden="true"
              className="absolute left-0 top-[6px] h-[2px] w-full origin-left bg-inverse"
              initial={false}
              animate={{ scaleX: (step + 1) / n }}
              transition={{ duration: 0.45, ease: EASE }}
            />
          </div>
          <ol className="mt-1 grid grid-cols-4 gap-3">
            {STEPS.map((s, i) => (
              <li
                key={s.stepper}
                className={i === 0 ? "text-left" : i === n - 1 ? "text-right" : "text-center"}
              >
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={i === step ? "step" : undefined}
                  className={`relative py-2.5 text-[14px] transition-colors duration-200 ${
                    i === step ? "font-medium text-text" : "text-text-muted hover:text-text"
                  }`}
                >
                  {s.stepper}
                </button>
              </li>
            ))}
          </ol>
        </div>

        {/* Mobile: deretan tombol yang bisa digeser */}
        <ol className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:hidden">
          {STEPS.map((s, i) => (
            <li key={s.stepper} className="shrink-0">
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === step ? "step" : undefined}
                className={`rounded-full px-4 py-2.5 text-[14px] font-medium transition-colors duration-300 ${
                  i === step ? "bg-brand text-on-dark" : "bg-brand-soft text-text"
                }`}
              >
                {s.stepper}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
