"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import { useId, useRef } from "react";
import { cropStyle, CROP_DEFAULT, CROP_MAX, type ProductCrop } from "../../lib/domain/commerce";
import { rupiah } from "../../lib/format";
import { isUnoptimizedImg, safeImg } from "../../lib/media";

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/**
 * Kartu produk seperti di daftar produk, dengan foto yang bisa diatur: geser untuk memilih bagian yang tampil, geser
 * penggeser untuk zoom. Hasilnya (zoom, x, y) disimpan di produk dan dipakai kartu di daftar produk.
 */
export default function CropCard({
  image,
  crop,
  onChange,
  name,
  price,
  unit,
  seller,
}: {
  image: string;
  crop: ProductCrop;
  onChange: (c: ProductCrop) => void;
  name: string;
  price: number;
  unit: string;
  seller: string;
}) {
  const zid = useId();
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; c: ProductCrop } | null>(null);
  const changed = crop.zoom !== CROP_DEFAULT.zoom || crop.x !== CROP_DEFAULT.x || crop.y !== CROP_DEFAULT.y;

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = box.current;
    if (!d || !el) return;
    const r = el.getBoundingClientRect();
    // seret ke kanan = foto ikut ke kanan = bagian kiri foto tampil, jadi titik fokus bergeser ke kiri
    const k = Math.max(d.c.zoom - 1, 0.35);
    onChange({
      zoom: d.c.zoom,
      x: clamp(d.c.x - ((e.clientX - d.x) / r.width) * (100 / k), 0, 100),
      y: clamp(d.c.y - ((e.clientY - d.y) / r.height) * (100 / k), 0, 100),
    });
  };
  const key = (e: React.KeyboardEvent) => {
    const step = 5;
    const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
    const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    onChange({ ...crop, x: clamp(crop.x + dx, 0, 100), y: clamp(crop.y + dy, 0, 100) });
  };

  return (
    <div>
      <div className="overflow-hidden rounded-[2px] border border-border bg-card">
        <div
          ref={box}
          role="group"
          tabIndex={0}
          aria-label="Foto di daftar produk. Geser atau pakai tombol panah untuk memilih bagian yang tampil."
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, c: crop };
          }}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={key}
          className="relative aspect-[3/2] cursor-grab touch-none select-none overflow-hidden bg-inverse active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand"
        >
          <div className="absolute inset-0" style={cropStyle(crop)}>
            <Image src={safeImg(image)} alt="" fill sizes="340px" unoptimized={isUnoptimizedImg(safeImg(image))} draggable={false} className="pointer-events-none object-cover" style={{ objectPosition: `${crop.x}% ${crop.y}%` }} />
          </div>
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10" />
        </div>
        <div className="flex flex-col gap-1 px-4 pb-4 pt-3">
          <p className="flex items-end gap-1">
            <span className="font-display text-[18px] tabular-nums tracking-[-0.01em] text-brand">{price > 0 ? rupiah(price) : "Rp -"}</span>
            <span className="text-[12px] text-text-muted">/ {unit.trim() || "pcs"}</span>
          </p>
          <p className="text-[15px] font-semibold leading-snug">{name.trim() || "Nama produkmu"}</p>
          <p className="text-[12px] text-text-muted">Oleh {seller}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2">
        <label htmlFor={zid} className="flex items-center justify-between text-[13px] font-medium">
          Zoom
          <span className="tabular-nums text-text-muted">{crop.zoom.toFixed(1).replace(".", ",")}x</span>
        </label>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Zoom out" disabled={crop.zoom <= 1} onClick={() => onChange({ ...crop, zoom: Math.max(1, Math.round((crop.zoom - 0.2) * 10) / 10) })} className="grid size-9 shrink-0 place-items-center rounded-[2px] border border-border-strong text-text transition-colors hover:bg-brand-soft disabled:opacity-40 disabled:hover:bg-transparent">
            <ZoomOut aria-hidden="true" className="size-4" strokeWidth={1.8} />
          </button>
          <input
            id={zid}
            type="range"
            min={1}
            max={CROP_MAX}
            step={0.1}
            value={crop.zoom}
            onChange={(e) => onChange({ ...crop, zoom: Number(e.target.value) })}
            className="min-w-0 flex-1 accent-[var(--color-brand)]"
          />
          <button type="button" aria-label="Zoom in" disabled={crop.zoom >= CROP_MAX} onClick={() => onChange({ ...crop, zoom: Math.min(CROP_MAX, Math.round((crop.zoom + 0.2) * 10) / 10) })} className="grid size-9 shrink-0 place-items-center rounded-[2px] border border-border-strong text-text transition-colors hover:bg-brand-soft disabled:opacity-40 disabled:hover:bg-transparent">
            <ZoomIn aria-hidden="true" className="size-4" strokeWidth={1.8} />
          </button>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] leading-4 text-text-muted">Geser fotonya untuk memilih bagian yang tampil di daftar produk.</p>
          <button
            type="button"
            disabled={!changed}
            onClick={() => onChange({ ...CROP_DEFAULT })}
            className="h-9 shrink-0 rounded-[2px] border border-border-strong px-3 text-[13px] font-medium transition-colors hover:bg-brand-soft disabled:opacity-40 disabled:hover:bg-transparent"
          >
            Setel ulang
          </button>
        </div>
      </div>
    </div>
  );
}
