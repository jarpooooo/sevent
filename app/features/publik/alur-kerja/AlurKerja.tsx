"use client";

import {
  animate,
  m as motion,
  useMotionValue,
  useTransform,
} from "motion/react";
import Image from "next/image";
import Link from "next/link";
import MosaicLoop from "../../../components/mosaic/MosaicLoop";
import { useSafeReducedMotion } from "../../../components/motion/useSafeReducedMotion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  Banknote,
  ClipboardCheck,
  Layers,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Ticket,
  UserCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";

type Role = "pabrik" | "umkm" | "pengguna";
type Step = { icon: LucideIcon; t: string; d: string; tag: string };

const FLOWS: Record<
  Role,
  { label: string; steps: Step[]; cta: { label: string; href: string } }
> = {
  pabrik: {
    label: "Pabrik",
    steps: [
      {
        icon: BadgeCheck,
        t: "Verifikasi profil pabrik",
        d: "Lengkapi data usaha, NIB 13 digit (wajib), dan NPWP. Pabrik Kawasan Berikat wajib mengisi izin KB dan kantor pabean; pabrik non-KB bersifat opsional.",
        tag: "Verifikasi Admin",
      },
      {
        icon: Layers,
        t: "Pilah lot sesuai grade",
        d: "Ukur luas layak pakai dan bidang utuh terbesar; sistem menghitung Grade A atau B untuk dijual terjangkau, sedangkan C, D, dan E disalurkan lewat jalur perca gratis (Rp0) dan diantar pabrik.",
        tag: "Grade A sampai E",
      },
      {
        icon: ClipboardCheck,
        t: "Pemeriksaan EXIM dan 3 dokumen",
        d: "Lakukan stock opname dan kelengkapan dokumen keluar (termasuk kepabeanan bagi pabrik Kawasan Berikat) sebelum dikirim.",
        tag: "Compliance Lock",
      },
      {
        icon: Banknote,
        t: "Kirim bahan dan pantau pendapatan",
        d: "Antar sendiri ke UMKM atau sediakan pickup gudang, lalu pantau pendapatan pabrik; tiap penjualan dipotong 2% untuk marketplace.",
        tag: "Potongan marketplace 2%",
      },
    ],
    cta: { label: "Masuk sebagai Pabrik", href: "/masuk" },
  },
  umkm: {
    label: "UMKM",
    steps: [
      {
        icon: UserCheck,
        t: "Daftar dan verifikasi usaha",
        d: "Masuk dengan akun Google atau demo, lalu lengkapi bukti usaha untuk membuka akses transaksi.",
        tag: "Akun UMKM",
      },
      {
        icon: Search,
        t: "Ambil bahan sesuai kebutuhan",
        d: "Beli lot Grade A dan B di jalur bahan pilihan, atau ajukan penerimaan gratis (Rp0) untuk perca Grade C, D, dan E lewat jalur perca gratis.",
        tag: "Katalog dan Perca gratis",
      },
      {
        icon: Store,
        t: "Buka workshop dan jual produk",
        d: "Jadwalkan kelas mengolah limbah untuk warga dan unggah produk jadi ke etalase Kainara.",
        tag: "Workshop dan Produk",
      },
      {
        icon: Wallet,
        t: "Pantau omzet dan laporan",
        d: "Lihat transaksi workshop maupun produk di satu dashboard, lalu unduh laporan penghasilan (komisi 5%).",
        tag: "Laporan penghasilan",
      },
    ],
    cta: { label: "Masuk sebagai UMKM", href: "/masuk" },
  },
  pengguna: {
    label: "Pengguna",
    steps: [
      {
        icon: UserCheck,
        t: "Buat dan verifikasi akun",
        d: "Masuk sebagai masyarakat umum lewat akun Google (langsung terverifikasi) atau daftar dengan email dan kata sandi.",
        tag: "Masyarakat umum",
      },
      {
        icon: ShoppingBag,
        t: "Pilih workshop atau produk",
        d: "Jelajahi jadwal kelas menjahit dan patchwork di dekatmu atau belanja karya olahan UMKM.",
        tag: "Workshop dan E-commerce",
      },
      {
        icon: ShieldCheck,
        t: "Bayar lewat Midtrans",
        d: "Nota pembelian dan tiket workshop terbit otomatis setelah pembayaran masuk.",
        tag: "Nota dan tiket otomatis",
      },
      {
        icon: Ticket,
        t: "Hadir di kelas atau terima paket",
        d: "Tunjukkan nomor tiket ke penyelenggara di lokasi workshop, atau pantau pengiriman produkmu.",
        tag: "Pengalaman langsung",
      },
    ],
    cta: { label: "Masuk sebagai Pengguna", href: "/masuk" },
  },
};

const ROLES = Object.keys(FLOWS) as Role[];
const EASE = [0.16, 1, 0.3, 1] as const;

type Pt = { x: number; y: number };
type Seg = { a: Pt; b: Pt; d: string };

/** Ukur kartu (offset* mengabaikan transform animasi) lalu buat kurva antar kartu. */
function measure(list: HTMLElement): { segs: Seg[]; w: number; h: number } {
  const cards = Array.from(list.children) as HTMLElement[];
  const desktop = window.matchMedia("(min-width: 640px)").matches;
  const segs: Seg[] = [];
  for (let i = 0; i < cards.length - 1; i++) {
    const c1 = cards[i];
    const c2 = cards[i + 1];
    let a: Pt, b: Pt, d: string;
    if (desktop) {
      // Benang menempel di sisi dalam tiap kartu (sisi yang menghadap tengah)
      const edge = (c: HTMLElement, idx: number) => ({
        x: idx % 2 ? c.offsetLeft : c.offsetLeft + c.offsetWidth,
        y: c.offsetTop + c.offsetHeight / 2,
      });
      a = edge(c1, i);
      b = edge(c2, i + 1);
      const mx = (a.x + b.x) / 2;
      d = `M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`;
    } else {
      a = {
        x: c1.offsetLeft + c1.offsetWidth / 2,
        y: c1.offsetTop + c1.offsetHeight,
      };
      b = { x: c2.offsetLeft + c2.offsetWidth / 2, y: c2.offsetTop };
      const my = (a.y + b.y) / 2;
      d = `M${a.x},${a.y} C${a.x},${my} ${b.x},${my} ${b.x},${b.y}`;
    }
    segs.push({ a, b, d });
  }
  return { segs, w: list.clientWidth, h: list.clientHeight };
}

const RISE = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

/** Pola titik di kanvas yang bergelombang pelan. Diam bila pengunjung minta gerak dikurangi. */
/**
 * Potongan foto bermosaik yang menempel di tepi layar. Satu kotak = TILE px, sama dengan strip
 * mosaik di beranda. Posisi dipilih tangan (bukan Math.random) supaya hasil server = klien.
 */
const TILE = 112;
const PIECES = [
  {
    src: "/images/umkm.webp",
    side: "left",
    top: "12%",
    rows: 3,
    seed: 51,
    pos: "50% 40%",
  },
  {
    src: "/images/stage-1.webp",
    side: "right",
    top: "26%",
    rows: 2,
    seed: 52,
    pos: "50% 50%",
  },
  {
    src: "/images/gudang.webp",
    side: "left",
    top: "56%",
    rows: 2,
    seed: 53,
    pos: "40% 50%",
  },
  {
    src: "/images/stage-3.webp",
    side: "right",
    top: "66%",
    rows: 3,
    seed: 54,
    pos: "50% 60%",
  },
] as const;

const DRAW_S = 0.5; // lama satu ruas benang mengalir

/**
 * Satu ruas benang: jalur dasar putus-putus + jalur progres. Panah duduk tepat di ujung depan
 * jalur progres (satu nilai `p` menggerakkan keduanya), jadi selalu memimpin alirannya.
 */
function Thread({
  d,
  on,
  lead,
  delay,
}: {
  d: string;
  on: boolean;
  lead: boolean;
  delay: number;
}) {
  const p = useMotionValue(0);
  const shown = useTransform(p, (v) => (v > 0.001 ? 1 : 0));
  const pathRef = useRef<SVGPathElement>(null);
  const arrowRef = useRef<SVGGElement>(null);
  const reduce = !!useSafeReducedMotion();

  useEffect(() => {
    const path = pathRef.current;
    const g = arrowRef.current;
    const len = path ? path.getTotalLength() : 0;
    const place = (v: number) => {
      if (!path || !g || !len) return;
      const at = Math.min(v * len, Math.max(0, len - 5)); // berhenti tepat sebelum titik kartu tujuan
      const t0 = path.getPointAtLength(Math.max(0, at - 1));
      const t1 = path.getPointAtLength(Math.min(len, at + 1));
      const tip = path.getPointAtLength(Math.max(0, at));
      const deg = (Math.atan2(t1.y - t0.y, t1.x - t0.x) * 180) / Math.PI;
      g.setAttribute(
        "transform",
        `translate(${tip.x} ${tip.y}) rotate(${deg})`,
      );
      // Tampil saat sedang mengalir, atau diam di ujung ruas terdepan
      g.style.opacity = v > 0.03 && (lead || v < 0.999) ? "1" : "0";
    };
    place(p.get());
    const unsub = p.on("change", place);
    const ctl = animate(p, on ? 1 : 0, {
      duration: reduce ? 0 : DRAW_S,
      ease: "easeInOut",
      delay: on && !reduce ? delay : 0,
    });
    return () => {
      unsub();
      ctl.stop();
    };
  }, [on, lead, delay, d, p, reduce]);

  return (
    <g>
      {/* Ukur dari jalur dasar: tanpa atribut pathLength yang dipasang motion */}
      <path
        ref={pathRef}
        d={d}
        fill="none"
        stroke="var(--color-mark-muted)"
        strokeWidth={2}
        strokeDasharray="4 7"
        strokeLinecap="round"
      />
      <motion.path
        d={d}
        fill="none"
        stroke="var(--color-brand)"
        strokeWidth={2.5}
        strokeLinecap="round"
        style={{ pathLength: p, opacity: shown }}
      />
      <g
        ref={arrowRef}
        style={{ opacity: 0 }}
        className="transition-opacity duration-150"
      >
        <path d="M1 0 -9 -5.5 -6.5 0 -9 5.5Z" fill="var(--color-brand)" />
      </g>
    </g>
  );
}

function DotWave() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = !!useSafeReducedMotion();

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const color =
      getComputedStyle(c).getPropertyValue("--color-mark-muted").trim() ||
      "#b7c0b8";
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const GAP = 28;
    const FRAME_MS = 40; // ~25fps sudah sangat mulus untuk gelombang lambat dan hemat baterai
    let w = 0;
    let h = 0;
    let raf = 0;
    let lastDraw = 0;
    let visible = false;

    const draw = (t: number) => {
      const s = t / 1000;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let y = GAP / 2; y < h; y += GAP) {
        for (let x = GAP / 2; x < w; x += GAP) {
          const wave = Math.sin(x * 0.011 + y * 0.004 + s * 0.9);
          const dy = wave * 5 + Math.sin(y * 0.02 + s * 0.5) * 1.5;
          const r = 1.05 + wave * 0.35;
          ctx.moveTo(x + r, y + dy);
          ctx.arc(x, y + dy, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    };
    const loop = (t: number) => {
      if (t - lastDraw >= FRAME_MS) {
        lastDraw = t;
        draw(t);
      }
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      if (reduce) draw(0);
      else if (visible && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else start();
    };

    const ro = new ResizeObserver(() => {
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(0);
      start();
    });
    // Hemat baterai: berhenti menggambar saat kanvas di luar layar atau tab tidak aktif
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
      else cancelAnimationFrame(raf);
    });
    ro.observe(c);
    io.observe(c);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      cancelAnimationFrame(raf);
    };
  }, [reduce]);

  return <canvas ref={ref} className="block size-full" />;
}

export default function AlurKerja() {
  const [role, setRole] = useState<Role>("pabrik");
  // `from` = langkah sebelumnya, untuk jeda benang yang mengalir ruas demi ruas
  const [{ active, from }, setStep] = useState<{
    active: number | null;
    from: number;
  }>({ active: 0, from: -1 });
  const setActive = (i: number | null) =>
    setStep((s) => ({ active: i, from: s.active ?? -1 }));
  const [intro, setIntro] = useState(true); // reveal awal hanya sekali; ganti tab tanpa jeda
  const [geo, setGeo] = useState<{ segs: Seg[]; w: number; h: number }>({
    segs: [],
    w: 0,
    h: 0,
  });
  const listRef = useRef<HTMLOListElement>(null);
  const flow = FLOWS[role];

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setGeo(measure(el)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [role]);

  // Mobile: langkah aktif mengikuti scroll. Kartu yang melewati pita tengah layar jadi aktif.
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const mq = window.matchMedia("(max-width: 639px)");
    let io: IntersectionObserver | null = null;
    const setup = () => {
      io?.disconnect();
      io = null;
      if (!mq.matches) return;
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            const i = Number((e.target as HTMLElement).dataset.i);
            setStep((s) =>
              s.active === i ? s : { active: i, from: s.active ?? -1 },
            );
          }
        },
        { rootMargin: "-25% 0px -35% 0px" },
      );
      for (const c of Array.from(el.children)) io.observe(c);
    };
    setup();
    mq.addEventListener("change", setup);
    return () => {
      mq.removeEventListener("change", setup);
      io?.disconnect();
    };
  }, [role]);

  const pick = (i: number) => {
    if (i !== active) setActive(i);
  };

  const switchRole = (r: Role) => {
    if (r === role) return;
    setRole(r);
    setIntro(false);
    setStep({ active: 0, from: -1 });
  };

  const reachedTo = active ?? -1;

  return (
    <section
      aria-labelledby="alur-judul"
      className="relative overflow-x-clip px-6 pb-24 pt-[calc(var(--nav-h)+28px)] md:pb-28 md:pt-[calc(var(--nav-h)+40px)]"
    >
      {/* Hanya >=1360px: talang samping kontainer 1040px baru muat satu kotak 112px tanpa kena kartu */}
      {PIECES.map((pc, i) => (
        <motion.div
          key={pc.src}
          aria-hidden="true"
          className="pointer-events-none absolute hidden overflow-hidden bg-inverse min-[1360px]:block"
          style={{
            top: pc.top,
            [pc.side]: 0,
            width: TILE,
            height: TILE * pc.rows,
          }}
          initial={{ opacity: 0, x: pc.side === "left" ? -24 : 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.6 + i * 0.12 }}
        >
          <Image
            src={pc.src}
            alt=""
            fill
            sizes="112px"
            className="object-cover"
            style={{ objectPosition: pc.pos }}
          />
          <MosaicLoop
            cols={1}
            rows={pc.rows}
            seed={pc.seed}
            line={1}
            slow={1.1}
            className="absolute inset-0"
          />
        </motion.div>
      ))}

      <motion.header
        className="mx-auto max-w-[1040px] text-center min-[1920px]:max-w-[1280px] min-[2400px]:max-w-[1440px]"
        initial="hidden"
        animate="show"
        variants={{ show: { transition: { staggerChildren: 0.08 } } }}
      >
        <motion.h1
          variants={RISE}
          id="alur-judul"
          className="font-display text-[clamp(34px,4.6vw,58px)] leading-[1.04] tracking-[-0.035em] md:whitespace-nowrap"
        >
          Bagaimana alur kerjanya?
        </motion.h1>
        <motion.p
          variants={RISE}
          className="mx-auto mt-4 max-w-[580px] text-[clamp(16px,1.3vw,18px)] leading-[1.55] text-text-muted"
        >
          Dari sisa kain di gudang pabrik, diolah UMKM, sampai menjadi kelas dan karya bagi masyarakat. Pilih peranmu.
        </motion.p>

        <motion.div variants={RISE} className="mt-6 flex justify-center">
          <div
            role="tablist"
            aria-label="Pilih alur"
            className="flex w-full max-w-[360px] rounded-full border border-line bg-card p-1 sm:inline-flex sm:w-auto sm:max-w-none"
          >
            {ROLES.map((r) => {
              const on = r === role;
              return (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  id={`tab-${r}`}
                  aria-selected={on}
                  aria-controls="alur-langkah"
                  onClick={() => switchRole(r)}
                  className={`relative flex-1 whitespace-nowrap rounded-full px-3 py-2.5 text-[14px] font-medium sm:flex-none sm:px-5 sm:text-[15px] transition-colors duration-300 ${
                    on ? "text-on-dark" : "text-text-muted hover:text-text"
                  }`}
                >
                  {on && (
                    <motion.span
                      layoutId="alur-pill"
                      className="absolute inset-0 rounded-full bg-brand"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 34,
                      }}
                    />
                  )}
                  <span className="relative">{FLOWS[r].label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>
      </motion.header>

      <div
        id="alur-langkah"
        role="tabpanel"
        aria-labelledby={`tab-${role}`}
        className="relative isolate mx-auto mt-10 max-w-[1040px] min-[1920px]:max-w-[1280px] min-[2400px]:max-w-[1440px] md:mt-12"
      >
        {/* Pola titik bergelombang; -z-10 di dalam `isolate` = selalu di bawah kartu, garis, dan tombol */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-10 -bottom-12 top-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_75%)]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.7 }}
          transition={{ duration: 1.2, delay: 0.3 }}
        >
          <DotWave />
        </motion.div>
        {/* Benang penghubung: jalur dasar putus-putus, lalu jalur progres sampai kartu aktif */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 overflow-visible"
          width={geo.w}
          height={geo.h}
          viewBox={`0 0 ${geo.w || 1} ${geo.h || 1}`}
        >
          {geo.segs.map((s, i) => (
            <Thread
              key={`${role}-${i}`}
              d={s.d}
              on={i < reachedTo}
              lead={i === reachedTo - 1}
              delay={Math.max(0, i - Math.max(from, 0)) * DRAW_S}
            />
          ))}
          {geo.segs
            .flatMap(
              (s, i) =>
                [
                  [s.a, i],
                  [s.b, i + 1],
                ] as const,
            )
            .map(([p, card], k) => (
              <circle
                key={k}
                cx={p.x}
                cy={p.y}
                r={4.5}
                className="transition-[fill] duration-300"
                fill={
                  card <= reachedTo
                    ? "var(--color-brand)"
                    : "var(--color-mark-muted)"
                }
              />
            ))}
        </svg>

        <motion.ol
          key={role}
          ref={listRef}
          className="relative flex flex-col sm:grid sm:grid-cols-2 sm:gap-x-[12%] sm:gap-y-6"
          initial="hidden"
          animate="show"
          variants={{
            show: {
              transition: {
                staggerChildren: 0.09,
                delayChildren: intro ? 0.35 : 0,
              },
            },
          }}
        >
          {flow.steps.map((s, i) => {
            const on = active === i;
            const Icon = s.icon;
            return (
              <motion.li
                key={s.t}
                data-i={i}
                tabIndex={0}
                aria-current={on ? "step" : undefined}
                onPointerEnter={(e) => e.pointerType === "mouse" && pick(i)}
                onClick={() => pick(i)}
                onFocus={() => active !== i && pick(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    pick(i);
                  }
                }}
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  show: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.55, ease: EASE },
                  },
                }}
                // Desktop: tiap kartu membentang 2 baris, mulai 1 baris di bawah kartu sebelumnya,
                // jadi kartu berikutnya mulai di tengah tinggi kartu sebelumnya.
                style={{
                  gridRow: `${i + 1} / span 2`,
                  gridColumn: (i % 2) + 1,
                }}
                className={`relative w-[calc(100%-1.5rem)] cursor-pointer outline-none sm:w-auto sm:self-start ${
                  i % 2 ? "ml-auto sm:ml-0" : ""
                } ${i > 0 ? "mt-10 sm:mt-0" : ""}`}
              >
                <motion.div
                  initial={false}
                  animate={{ y: on ? -6 : 0 }}
                  transition={{ type: "spring", stiffness: 360, damping: 26 }}
                  className={`relative flex flex-col overflow-hidden rounded-[2px] border bg-card p-6 transition-[border-color,box-shadow] duration-300 md:p-7 ${
                    on
                      ? "border-brand shadow-[0_18px_40px_-18px_var(--color-border-strong)]"
                      : "border-line hover:border-border-strong"
                  } [li:focus-visible>&]:outline [li:focus-visible>&]:outline-2 [li:focus-visible>&]:outline-offset-3 [li:focus-visible>&]:outline-focus`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex size-11 items-center justify-center rounded-full transition-colors duration-300 ${
                        on
                          ? "bg-brand text-on-dark"
                          : "bg-brand-soft text-brand"
                      }`}
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-5"
                        strokeWidth={1.8}
                      />
                    </span>
                    <span
                      className={`font-display text-[28px] leading-none tracking-[-0.03em] tabular-nums transition-colors duration-300 ${
                        on ? "text-brand" : "text-text-faint"
                      }`}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h2 className="mt-5 font-display text-[22px] leading-tight tracking-[-0.02em]">
                    {s.t}
                  </h2>
                  <p className="mt-2 text-[15px] leading-[1.55] text-text-soft">
                    {s.d}
                  </p>
                  <span className="mt-5 w-fit rounded-full bg-brand-soft px-3 py-1 text-[12.5px] font-medium text-brand">
                    {s.tag}
                  </span>
                </motion.div>
              </motion.li>
            );
          })}
        </motion.ol>

        <motion.div
          className="relative mt-16 text-center"
          initial="hidden"
          animate="show"
          variants={{
            hidden: RISE.hidden,
            show: {
              ...RISE.show,
              transition: { ...RISE.show.transition, delay: 0.25 },
            },
          }}
        >
          <Link
            href={flow.cta.href}
            className="inline-block rounded-[2px] bg-brand px-[26px] py-3.5 text-[16px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
          >
            {flow.cta.label}
          </Link>
          <p className="mt-4 text-[13px] leading-5 text-text-muted">
            Setiap akun pabrik dan UMKM ditinjau oleh Admin di Panel Admin.
          </p>
        </motion.div>
      </div>
    </section>
  );
}