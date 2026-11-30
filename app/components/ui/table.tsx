import type { ReactNode } from "react";
import { panel } from "./styles";

type Tone = "ok" | "wait" | "idle";
const TONE: Record<Tone, string> = {
  ok: "bg-brand-soft text-brand",
  wait: "bg-warn-soft text-text",
  idle: "border border-line text-text-muted",
};

/** Pil status. Warna kuning = menunggu tindakan; hijau muda = berjalan baik. */
export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-[5px] text-[12px] font-medium ${TONE[tone]}`}>
      {children}
    </span>
  );
}

/**
 * Lebar minimum tabel dari definisi kolomnya: kolom piksel dihitung penuh, kolom lentur (fr atau minmax)
 * diberi 150px, ditambah jarak antarkolom dan bantalan. Dengan begitu teks tidak pernah menabrak kolom sebelahnya;
 * layar sempit menggeser tabel ke samping.
 */
export const tableMin = (widths: string) => {
  const cols = widths.match(/minmax\([^)]*\)|\S+/g) ?? [];
  const sum = cols.reduce((n, c) => n + (/^\d+(\.\d+)?px$/.test(c) ? parseFloat(c) : 150), 0);
  return Math.ceil(sum + 16 * Math.max(0, cols.length - 1) + 48);
};

/**
 * Nomor urut di kiri tabel lewat penghitung CSS: pseudo-elemen ::before menjadi sel pertama tiap baris,
 * jadi pemakai tabel tidak perlu mengubah isi barisnya. Kolom nomor lebar tetap, ikut digeser bersama tabel.
 */
export const withNo = (widths: string) => `44px ${widths}`;
export const NO_RESET = "[counter-reset:baris]";
export const NO_HEAD = "before:content-['No'] before:tabular-nums";
export const NO_ROW = "[counter-increment:baris] before:content-[counter(baris)] before:tabular-nums before:text-text-muted";

/** Isi sel boleh menyusut dan turun baris, bukan meluber ke kolom sebelah. */
export const CELL_FIT = "[&>*]:min-w-0 [&>*]:break-words";

/** Tabel sederhana dengan kepala bertinta lembut, bisa digeser ke samping di layar sempit. */
export function Table({
  head,
  widths,
  children,
  label,
}: {
  head: string[];
  widths: string;
  children: ReactNode;
  label: string;
}) {
  return (
    <div className={`${panel} overflow-hidden ${NO_RESET}`}>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
        <div style={{ minWidth: tableMin(withNo(widths)) }}>
          <div
            className={`grid items-center gap-4 rounded-full bg-brand-soft/50 px-6 py-3 text-[12px] font-medium text-text-muted ${CELL_FIT} ${NO_HEAD}`}
            style={{ gridTemplateColumns: withNo(widths) }}
          >
            {head.map((h) => (
              <span key={h}>{h}</span>
            ))}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function Row({ widths, children }: { widths: string; children: ReactNode }) {
  return (
    <div
      className={`grid items-center gap-4 border-t border-border px-6 py-[18px] text-[14px] first:border-t-0 ${CELL_FIT} ${NO_ROW}`}
      style={{ gridTemplateColumns: withNo(widths) }}
    >
      {children}
    </div>
  );
}

export function MiniBar({ pct }: { pct: number }) {
  return (
    <span aria-hidden="true" className="block h-1.5 w-[127px] overflow-hidden rounded-full bg-brand-soft">
      <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
    </span>
  );
}
