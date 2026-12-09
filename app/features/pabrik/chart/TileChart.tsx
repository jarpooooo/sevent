"use client";

import Link from "next/link";
import { m as motion } from "motion/react";
import { useState, type FocusEvent, type MouseEvent } from "react";
import { useSafeReducedMotion } from "../../../components/motion/useSafeReducedMotion";
import { marketplaceCut } from "../../../lib/domain/pricing";
import {
  PABRIK_SERIES_KEYS,
  PABRIK_SERIES_META,
  type HistogramSeries,
  type HistogramTile,
  type PabrikSeriesKey,
} from "../../../lib/domain/pabrik-analytics";
import { num, rupiah } from "../../../lib/format";

const EASE = [0.16, 1, 0.3, 1] as const;

type Hover = { col: number; tile?: string; top?: number };

const tileAria = (t: HistogramTile) =>
  `Pesanan #${t.id}, ${t.title} (${PABRIK_SERIES_META[t.series].short}), ${num(t.kg)} kg, ${rupiah(t.value)}${t.pending ? ", menunggu konfirmasi" : ""}`;

const compactRp = (v: number) =>
  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1).replace(".", ",")}jt` : `${Math.round(v / 1000)}rb`;

/**
 * Histogram bertumpuk otomatis (auto-scaled) berbasis `HistogramSeries`.
 * Satu kolom = satu periode (minggu atau hari), satu ubin = satu pesanan Grade A–B.
 * Tinggi batang selalu proporsional terhadap puncak periode (`maxBucketTotal`), siap untuk data backend skala berapapun.
 */
export default function TileChart({
  series,
  zoneH = 210,
  daily = false,
  label,
}: {
  series: HistogramSeries;
  zoneH?: number;
  daily?: boolean;
  label: string;
}) {
  const reduce = useSafeReducedMotion();
  const [hover, setHover] = useState<Hover | null>(null);
  const cols = series.buckets;
  const max = Math.max(series.maxBucketTotal, 1);
  const last = cols.length - 1;

  if (series.paidOrderCount === 0) {
    return (
      <div className="flex min-h-[180px] items-center justify-center rounded-[2px] border border-dashed border-line bg-surface/50 px-6 py-10 text-center">
        <p className="max-w-[400px] text-[14px] leading-5 text-text-muted">
          Belum ada transaksi jual Grade A dan B pada periode ini. Perca gratis (Grade C, D, dan E) disalurkan Rp0 dan tidak tercatat di omzet.
        </p>
      </div>
    );
  }

  const enterTile = (i: number, t: HistogramTile) => (e: MouseEvent | FocusEvent) => {
    const el = e.currentTarget as HTMLElement;
    const col = el.closest<HTMLElement>("[data-col]");
    const top = col ? el.getBoundingClientRect().top - col.getBoundingClientRect().top : 0;
    setHover({ col: i, tile: t.id, top });
  };

  return (
    <div className="relative pt-3">
      {/* Garis bantu puncak + label skala rupiah */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-3 border-t border-dashed border-line" />
      <p
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0.5 bg-panel pl-2 text-[11px] tabular-nums text-text-muted"
      >
        Puncak {rupiah(series.maxBucketTotal)}
      </p>

      <div
        role="group"
        aria-label={label}
        className="relative grid items-end gap-2 sm:gap-3"
        style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}
        onMouseLeave={() => setHover(null)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHover(null);
        }}
      >
        {cols.map((c, i) => {
          const on = hover?.col === i;
          const flip = i >= last - 1;
          const tile = on && hover?.tile ? c.tiles.find((t) => t.id === hover.tile) : undefined;
          const bySeries = PABRIK_SERIES_KEYS.map((s) => ({
            s,
            v: c.tiles.filter((t) => t.series === s).reduce((a, t) => a + t.value, 0),
          }))
            .filter((x) => x.v > 0)
            .sort((a, b) => b.v - a.v);

          // Tinggi total kolom proporsional terhadap puncak (menyisakan ruang celah antar ubin)
          const usableH = zoneH - 18;
          const gapTotal = Math.max(0, c.tiles.length - 1) * 2;
          const colTargetH = c.total > 0 ? Math.max(10, Math.round((c.total / max) * usableH)) : 0;
          const innerH = Math.max(c.tiles.length * 8, colTargetH - gapTotal);

          return (
            <div
              key={c.key}
              data-col
              onMouseEnter={() => setHover((h) => (h?.col === i ? h : { col: i }))}
              className={`relative flex flex-col items-center rounded-[2px] transition-colors duration-200 ${
                daily ? "px-1 py-2" : "px-0.5 py-1"
              } ${on ? "bg-brand-soft/45" : ""}`}
            >
              <div className="flex w-full items-end justify-center border-b border-divider pb-[1px]" style={{ height: zoneH }}>
                {c.tiles.length > 0 ? (
                  <motion.div
                    className="flex w-full max-w-[54px] flex-col gap-[2px]"
                    style={{ transformOrigin: "bottom" }}
                    initial={reduce ? false : { scaleY: 0.08, opacity: 0 }}
                    whileInView={{ scaleY: 1, opacity: 1 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.45, ease: EASE, delay: reduce ? 0 : i * 0.03 }}
                  >
                    {c.tiles.map((t) => {
                      const h = Math.max(8, Math.round((t.value / Math.max(c.total, 1)) * innerH));
                      const meta = PABRIK_SERIES_META[t.series];
                      return (
                        <Link
                          key={t.id}
                          href={t.href}
                          aria-label={tileAria(t)}
                          onMouseEnter={enterTile(i, t)}
                          onFocus={enterTile(i, t)}
                          onMouseLeave={() => setHover({ col: i })}
                          onBlur={() => setHover({ col: i })}
                          className={`flex items-center justify-center rounded-[2px] text-[11px] font-medium tabular-nums outline-offset-[1px] transition-[outline-color,opacity] hover:outline-2 hover:outline-text focus-visible:outline-2 focus-visible:outline-text ${
                            t.pending ? "border border-dashed border-brand bg-brand-soft text-brand" : ""
                          } ${!t.pending && (meta.dark ? "text-text" : "text-surface")}`}
                          style={{ height: h, backgroundColor: t.pending ? undefined : meta.color }}
                        >
                          {daily && h >= 22 && !t.pending ? compactRp(t.value) : null}
                        </Link>
                      );
                    })}
                  </motion.div>
                ) : (
                  <span aria-hidden="true" className="mb-1 block h-[2px] w-full max-w-[36px] bg-line/70" />
                )}
              </div>

              <span
                className={`mt-2 block w-full truncate text-center leading-4 ${
                  daily ? "text-[13px] font-medium text-text" : "text-[11px] text-text-muted"
                }`}
              >
                {c.label}
              </span>
              {daily && (
                <span className="mt-1 block text-center text-[11px] tabular-nums leading-[14px] text-text-muted">
                  {c.total > 0 ? rupiah(c.total) : "Rp0"}
                </span>
              )}

              {/* Tooltip ubin satuan */}
              {tile && (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute z-20 flex w-max max-w-[260px] flex-col gap-1 rounded-[2px] bg-inverse px-3.5 py-3 text-[12px] leading-[15px] text-on-dark shadow-[0_8px_24px_rgb(11_15_12/0.18)]"
                  style={{
                    top: Math.max(8, (hover?.top ?? 16) - 8),
                    ...(flip ? { right: "calc(100% + 8px)" } : { left: "calc(100% + 8px)" }),
                  }}
                >
                  <span className="font-semibold">{tile.title}</span>
                  <span className="text-on-dark-muted">
                    {PABRIK_SERIES_META[tile.series].short}, {num(tile.kg)} kg
                  </span>
                  <span className="mt-0.5 font-medium tabular-nums">
                    {rupiah(tile.value)} (potongan marketplace 5%: {rupiah(marketplaceCut(tile.value))})
                  </span>
                  <span className="text-[11px] text-on-dark-muted">
                    #{tile.id} · {tile.pending ? "Menunggu konfirmasi UMKM" : "Terkonfirmasi"}
                    {" · klik untuk detail"}
                  </span>
                </div>
              )}

              {/* Tooltip ringkasan kolom harian */}
              {daily && on && !tile && c.total > 0 && (
                <div
                  role="tooltip"
                  className={`pointer-events-none absolute bottom-full z-20 mb-2 flex w-[270px] flex-col gap-1.5 rounded-[2px] bg-inverse px-3.5 py-3 text-[12px] leading-[15px] text-on-dark shadow-[0_8px_24px_rgb(11_15_12/0.18)] ${
                    i === 0 ? "left-0" : i === last ? "right-0" : "left-1/2 -translate-x-1/2"
                  }`}
                >
                  <span className="text-on-dark-muted">{c.full}</span>
                  <span className="text-[15px] font-semibold tabular-nums leading-5">Total {rupiah(c.total)}</span>
                  {bySeries.map((x) => (
                    <span key={x.s} className="flex items-center justify-between gap-4">
                      <span className="truncate">{PABRIK_SERIES_META[x.s].short}</span>
                      <span className="font-medium tabular-nums">{rupiah(x.v)}</span>
                    </span>
                  ))}
                  <span className="mt-0.5 border-t border-on-dark/20 pt-1 text-[11px] tabular-nums text-on-dark-muted">
                    Potongan marketplace 5%: {rupiah(marketplaceCut(c.total))}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Legenda kategori Grade A–B + penanda ubin putus-putus untuk pesanan menunggu konfirmasi. */
export function ChartLegend({
  items = PABRIK_SERIES_KEYS,
  pending,
  dailyStyle,
}: {
  items?: PabrikSeriesKey[];
  pending?: boolean;
  dailyStyle?: boolean;
}) {
  return (
    <ul className={`flex flex-wrap items-center ${dailyStyle ? "gap-x-5 gap-y-1.5" : "gap-x-4 gap-y-1.5"}`}>
      {items.map((k) => (
        <li key={k} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`block rounded-[2px] ${dailyStyle ? "size-3" : "size-2.5"}`}
            style={{ backgroundColor: PABRIK_SERIES_META[k].color }}
          />
          <span className={dailyStyle ? "text-[12px] leading-[15px]" : "text-[11px] leading-[13px] text-text-muted"}>
            {dailyStyle ? PABRIK_SERIES_META[k].name : PABRIK_SERIES_META[k].short}
          </span>
        </li>
      ))}
      {pending && (
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="block size-2.5 rounded-[2px] border border-dashed border-brand bg-brand-soft" />
          <span className={dailyStyle ? "text-[12px] leading-[15px] text-text-muted" : "text-[11px] leading-[13px] text-text-muted"}>
            Menunggu konfirmasi
          </span>
        </li>
      )}
    </ul>
  );
}
