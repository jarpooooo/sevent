"use client";

import { Maximize2, Minus, Plus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

/** Berkas yang dibuka di penampil. Tanpa `data`, berkasnya belum diunggah pemilik akun. */
export type Berkas = { name: string; sub?: string; type?: "image" | "pdf"; data?: string };

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
const tbtn =
  "grid h-9 min-w-9 place-items-center rounded-[2px] border border-border-strong px-2.5 text-[14px] font-medium transition-colors hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-40";

/** Halaman pengganti untuk berkas yang belum diunggah: jelas berlabel, tidak meniru dokumen asli. */
const placeholder = (name: string) => {
  const esc = name.replace(/[<>&"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200"><rect width="900" height="1200" fill="#f8f9f5"/><rect x="40" y="40" width="820" height="1120" fill="none" stroke="#bfc8c2" stroke-width="2" stroke-dasharray="14 10"/><text x="450" y="560" text-anchor="middle" font-family="sans-serif" font-size="40" fill="#1b2a24">Berkas belum diunggah</text><text x="450" y="620" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#5a6a62">${esc}</text><text x="450" y="690" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#5a6a62">Pemilik akun belum mengunggah berkas ini.</text><text x="450" y="730" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#5a6a62">Isinya tampil di sini setelah diunggah.</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

/**
 * Penampil berkas bukti untuk Admin: jendela dialog dengan zoom (tombol, + dan -, ctrl dan roda), geser dengan seret,
 * dan Esc untuk menutup. PDF dibuka di penampil bawaan browser dengan zoom yang sama.
 */
export default function BerkasViewer({ berkas, onClose }: { berkas: Berkas; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  const area = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; sl: number; st: number } | null>(null);
  const isPdf = berkas.type === "pdf" && !!berkas.data;
  const src = berkas.data && !isPdf ? berkas.data : isPdf ? undefined : placeholder(berkas.name);

  // PDF: blob URL (data URL di iframe sering diblokir browser)
  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfErr, setPdfErr] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  useEffect(() => {
    if (!isPdf || !berkas.data) return;
    let url = "";
    let live = true;
    fetch(berkas.data)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.blob();
      })
      .then((b) => {
        if (!live) return;
        url = URL.createObjectURL(b);
        setPdfUrl(url);
        setPdfErr(false);
      })
      .catch(() => {
        if (live) setPdfErr(true);
      });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [isPdf, berkas.data]);

  const step = (dir: 1 | -1) =>
    setZoom((z) => {
      const i = ZOOMS.findIndex((v) => Math.abs(v - z) < 0.01);
      return ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? ZOOMS.indexOf(1) : i) + dir))]!;
    });

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const lock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = lock;
      prev?.focus?.();
    };
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "+" || e.key === "=") step(1);
    else if (e.key === "-" || e.key === "_") step(-1);
    else if (e.key === "0") setZoom(1);
    else if (e.key === "Tab") {
      // fokus tetap di dalam dialog
      const f = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], iframe")];
      if (!f.length) return;
      const first = f[0]!;
      const last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    } else return;
    e.preventDefault();
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    step(e.deltaY < 0 ? 1 : -1);
  };
  const down = (e: React.PointerEvent) => {
    const a = area.current;
    if (!a || isPdf) return;
    drag.current = { x: e.clientX, y: e.clientY, sl: a.scrollLeft, st: a.scrollTop };
    a.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    const a = area.current;
    if (!d || !a) return;
    a.scrollLeft = d.sl - (e.clientX - d.x);
    a.scrollTop = d.st - (e.clientY - d.y);
  };
  const up = () => {
    drag.current = null;
  };

  const pct = Math.round(zoom * 100);
  const pdfSrc = useMemo(() => (pdfUrl ? `${pdfUrl}#${zoom === 1 ? "view=FitH" : `zoom=${pct}`}` : ""), [pdfUrl, zoom, pct]);

  return (
    <div className="fixed inset-0 z-[70] flex items-stretch justify-center bg-text/60 p-0 sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Pratinjau berkas ${berkas.name}`}
        tabIndex={-1}
        onKeyDown={onKey}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-[1100px] flex-col bg-surface sm:rounded-[2px]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="truncate text-[16px] font-medium">{berkas.name}</h2>
            {berkas.sub && <p className="truncate text-[13px] text-text-muted">{berkas.sub}</p>}
          </div>
          <button ref={closeBtn} type="button" onClick={onClose} aria-label="Tutup pratinjau" className={tbtn}>
            <X aria-hidden="true" className="size-4" strokeWidth={1.8} />
          </button>
        </header>

        <div role="group" aria-label="Zoom pratinjau" className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5 sm:px-5">
          <span className="mr-1 text-[13px] text-text-muted">Zoom</span>
          <button type="button" aria-label="Perkecil" onClick={() => step(-1)} disabled={zoom <= ZOOMS[0]!} className={tbtn}>
            <Minus aria-hidden="true" className="size-4" strokeWidth={1.8} />
          </button>
          <output aria-live="polite" className="min-w-[52px] text-center text-[14px] font-medium tabular-nums">
            {pct}%
          </output>
          <button type="button" aria-label="Perbesar" onClick={() => step(1)} disabled={zoom >= ZOOMS[ZOOMS.length - 1]!} className={tbtn}>
            <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
          </button>
          <button type="button" onClick={() => setZoom(1)} className="flex h-9 items-center gap-1.5 rounded-[2px] border border-border-strong px-3 text-[14px] font-medium transition-colors hover:bg-brand-soft">
            <Maximize2 aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
            Pas lebar
          </button>
          {isPdf && (pdfUrl || berkas.data) && (
            <a
              href={pdfUrl || berkas.data}
              target="_blank"
              rel="noopener noreferrer"
              download={berkas.name}
              className="flex h-9 items-center rounded-[2px] border border-brand px-3 text-[13px] font-medium text-brand transition-colors hover:bg-brand-soft"
            >
              Buka / Unduh PDF
            </a>
          )}
          <span className="ml-auto hidden text-[12px] text-text-muted md:inline">
            {isPdf ? "Zoom mengikuti penampil PDF browser." : "Seret untuk menggeser. Tombol + dan - juga bisa dipakai."}
          </span>
        </div>

        <div
          ref={area}
          onWheel={onWheel}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          role="region"
          aria-label="Isi berkas"
          className={`min-h-0 flex-1 overflow-auto bg-brand-soft/40 p-3 sm:p-5 ${isPdf ? "" : "cursor-grab active:cursor-grabbing"}`}
          style={{ touchAction: isPdf ? "auto" : "pan-x pan-y" }}
        >
          {isPdf ? (
            pdfErr ? (
              <div className="flex flex-col items-center gap-3 py-16 text-center text-[14px] text-text-muted">
                <p>PDF belum bisa ditampilkan di dalam kotak ini.</p>
                {berkas.data && (
                  <a
                    href={berkas.data}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-[2px] bg-brand px-4 py-2 text-[13px] font-medium text-on-dark hover:bg-brand-hover"
                  >
                    Buka PDF di tab baru
                  </a>
                )}
              </div>
            ) : pdfSrc ? (
              <iframe key={pdfSrc} title={berkas.name} src={pdfSrc} className="h-[70svh] w-full border border-line bg-card" />
            ) : (
              <p className="py-16 text-center text-[14px] text-text-muted">Membuka PDF...</p>
            )
          ) : imgErr ? (
            <p className="py-16 text-center text-[14px] text-text-muted">Gambar berkas belum bisa dimuat. Periksa koneksi lalu buka ulang.</p>
          ) : (
            <div style={{ width: `${zoom * 100}%` }} className="mx-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`Isi berkas ${berkas.name}`}
                draggable={false}
                onError={() => setImgErr(true)}
                className="block h-auto w-full select-none border border-line bg-card"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
