"use client";

import { m as motion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useSafeReducedMotion } from "../../components/motion/useSafeReducedMotion";
import { saveBlob } from "../../lib/documents/render";
import { pagesToPdf } from "./pdf";

const EASE = [0.16, 1, 0.3, 1] as const;
const ZOOMS = [0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.15, 1.25, 1.5, 1.75, 2];
const zbtn =
  "grid h-9 min-w-9 place-items-center rounded-[2px] border border-border-strong px-2.5 text-[14px] font-medium transition-colors hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-40";
const btn = "h-11 rounded-[2px] px-5 text-[14px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";

/** Ubin yang menyala bergantian selagi dokumen disusun, sama seperti bahasa mozaik di layar lain. */
function Memuat() {
  const reduce = useSafeReducedMotion();
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-4 py-24">
      <div aria-hidden="true" className="grid grid-cols-6 gap-1.5">
        {Array.from({ length: 12 }, (_, i) => (
          <motion.span
            key={i}
            className="block size-6 rounded-[2px] bg-brand"
            initial={{ opacity: 0.15 }}
            animate={reduce ? { opacity: 0.4 } : { opacity: [0.15, 0.9, 0.15] }}
            transition={reduce ? undefined : { duration: 1.6, repeat: Infinity, ease: "easeInOut", delay: ((i * 7) % 12) * 0.1 }}
          />
        ))}
      </div>
      <p className="text-[14px] text-text-muted">Menyusun dokumen...</p>
    </div>
  );
}

/**
 * Pratinjau .docx di layar (docx-preview) dengan zoom, Unduh DOCX, dan Unduh PDF (foto per halaman).
 * `build` menyusun berkas dari template; disusun ulang setiap `buildKey` berubah.
 * `header` menerima tombol unduh supaya halaman pemakai menaruhnya di kepala halaman.
 */
export default function DocxPreview({
  build,
  buildKey,
  fileBase,
  header,
  children,
}: {
  build: (() => Promise<Blob>) | null;
  buildKey: string;
  /** nama berkas unduhan tanpa ekstensi */
  fileBase: string;
  header: (actions: ReactNode) => ReactNode;
  children?: ReactNode;
}) {
  const reduce = useSafeReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const blobRef = useRef<Blob | null>(null);
  const natural = useRef(0); // lebar halaman pada zoom 100%, diukur saat dokumen siap
  const buildRef = useRef(build);
  useEffect(() => {
    buildRef.current = build;
  });
  const [state, setState] = useState<"memuat" | "siap" | "gagal">("memuat");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<"docx" | "pdf" | null>(null);
  const [zoom, setZoom] = useState(1);
  const ready = !!build;

  // Susun .docx, lalu tampilkan sebagai halaman di layar.
  useEffect(() => {
    const make = buildRef.current;
    if (!ready || !make || !host.current) return;
    let live = true;
    setState("memuat");
    setErr("");
    (async () => {
      try {
        const blob = await make();
        const { renderAsync } = await import("docx-preview");
        if (!live || !host.current) return;
        host.current.innerHTML = "";
        await renderAsync(blob, host.current, undefined, {
          className: "docx",
          inWrapper: true,
          breakPages: true,
          ignoreLastRenderedPageBreak: true,
          useBase64URL: true,
        });
        if (!live) return;
        blobRef.current = blob;
        setState("siap");
      } catch (e) {
        if (!live) return;
        setErr(e instanceof Error ? e.message : "Dokumen gagal ditampilkan.");
        setState("gagal");
      }
    })();
    return () => {
      live = false;
    };
  }, [buildKey, ready]);

  const step = (dir: 1 | -1) => {
    setZoom((z) => {
      const i = ZOOMS.findIndex((v) => Math.abs(v - z) < 0.011);
      if (i >= 0) return ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, i + dir))]!;
      // dari nilai "pas lebar": ke langkah terdekat di arah yang diminta
      return dir > 0 ? (ZOOMS.find((v) => v > z) ?? ZOOMS[ZOOMS.length - 1]!) : ([...ZOOMS].reverse().find((v) => v < z) ?? ZOOMS[0]!);
    });
  };
  const fit = () => {
    if (!natural.current || !area.current) return;
    const inner = area.current.clientWidth - 32; // ruang dalam kotak, dikurangi padding
    setZoom(Math.min(2, Math.max(0.4, Math.floor((inner / natural.current) * 100) / 100)));
  };

  // Layar sempit: mulai dari pas lebar supaya satu halaman langsung terbaca utuh.
  useEffect(() => {
    if (state !== "siap" || !area.current) return;
    const page = host.current?.querySelector<HTMLElement>("section.docx");
    if (!page) return;
    natural.current = page.offsetWidth;
    const inner = area.current.clientWidth - 32;
    if (inner < natural.current) setZoom(Math.max(0.4, Math.floor((inner / natural.current) * 100) / 100));
  }, [state]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "+" || e.key === "=") step(1);
    else if (e.key === "-" || e.key === "_") step(-1);
    else if (e.key === "0") setZoom(1);
    else return;
    e.preventDefault();
  };

  const downloadDocx = () => {
    if (!blobRef.current) return;
    saveBlob(blobRef.current, `${fileBase}.docx`);
  };

  // PDF dibuat dari halaman pratinjau pada ukuran aslinya, apa pun zoom layar.
  const downloadPdf = async () => {
    const pages = Array.from(host.current?.querySelectorAll<HTMLElement>("section.docx") ?? []);
    if (!pages.length) return;
    setBusy("pdf");
    setErr("");
    const prevZoom = host.current ? host.current.style.zoom : "";
    if (host.current) host.current.style.zoom = "1";
    try {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await pagesToPdf(pages, `${fileBase}.pdf`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "PDF gagal dibuat.");
    } finally {
      if (host.current) host.current.style.zoom = prevZoom;
      setBusy(null);
    }
  };

  const actions = (
    <div className="flex flex-wrap gap-3">
      <button type="button" onClick={() => window.print()} disabled={state !== "siap" || busy !== null} className={`${btn} border border-border-strong hover:bg-brand-soft`}>
        Cetak
      </button>
      <button type="button" onClick={downloadDocx} disabled={state !== "siap" || busy !== null} className={`${btn} border border-brand text-brand hover:bg-brand-soft`}>
        Unduh DOCX
      </button>
      <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={downloadPdf} disabled={state !== "siap" || busy !== null} className={`${btn} bg-brand text-surface hover:bg-brand-hover`}>
        {busy === "pdf" ? "Menyiapkan PDF..." : "Unduh PDF"}
      </motion.button>
    </div>
  );

  return (
    <>
      <style>{`
        .dok-host .docx-wrapper{background:transparent!important;padding:0!important;align-items:flex-start}
        .dok-host section.docx{box-shadow:0 0 0 1px rgba(11,15,12,.15)!important;margin-bottom:20px!important;max-width:none}
        @media print{
          body *{visibility:hidden!important}
          .dok-host,.dok-host *{visibility:visible!important}
          .dok-host{position:absolute!important;left:0;top:0;zoom:1!important;display:block!important}
          .dok-host .docx-wrapper{padding:0!important}
          .dok-host section.docx{box-shadow:none!important;margin:0!important;break-after:page}
        }
      `}</style>
      {header(actions)}
      {children}

      <div role="group" aria-label="Zoom pratinjau" className="mt-6 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[13px] text-text-muted">Zoom</span>
        <button type="button" aria-label="Perkecil" onClick={() => step(-1)} disabled={state !== "siap" || zoom <= ZOOMS[0]!} className={zbtn}>
          &minus;
        </button>
        <output aria-live="polite" className="min-w-[52px] text-center text-[14px] font-medium tabular-nums">
          {Math.round(zoom * 100)}%
        </output>
        <button type="button" aria-label="Perbesar" onClick={() => step(1)} disabled={state !== "siap" || zoom >= ZOOMS[ZOOMS.length - 1]!} className={zbtn}>
          +
        </button>
        <button type="button" onClick={() => setZoom(1)} disabled={state !== "siap"} className={zbtn}>
          100%
        </button>
        <button type="button" onClick={fit} disabled={state !== "siap"} className={zbtn}>
          Pas lebar
        </button>
        <span className="hidden text-[12px] text-text-muted sm:inline">Tombol + dan - juga bisa dipakai saat halaman dokumen terfokus.</span>
      </div>

      <div
        ref={area}
        className="mt-3 overflow-auto rounded-[2px] border border-line bg-surface/40 p-4 sm:p-6"
        style={{ maxHeight: "calc(100svh - 160px)" }}
        role="region"
        aria-label="Halaman dokumen"
        tabIndex={0}
        onKeyDown={onKey}
      >
        {state === "memuat" && <Memuat />}
        {state === "gagal" && (
          <p role="alert" className="py-16 text-[14px] text-text-soft">
            {err || "Dokumen gagal ditampilkan."}
          </p>
        )}
        <motion.div
          ref={host}
          className="dok-host mx-auto w-fit"
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={state === "siap" ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.6, ease: EASE }}
          style={{ display: state === "siap" ? undefined : "none", zoom }}
        />
      </div>
      <p role="alert" className="mt-4 min-h-4 text-[13px] text-text-soft">
        {state === "siap" ? err : ""}
      </p>
      <p className="mt-2 text-[12px] leading-[15px] text-text-muted">
        PDF dibuat dari tampilan di atas dan berupa gambar per halaman, jadi teksnya tidak bisa diseleksi. Untuk teks yang bisa disunting, unduh DOCX.
      </p>
    </>
  );
}
