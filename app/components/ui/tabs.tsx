"use client";

import { type ReactNode, useRef } from "react";

/**
 * Tab utama: teks dengan garis bawah pada yang aktif, di atas garis pemisah tipis. Dipakai untuk membagi halaman
 * menjadi bagian yang setara (mis. Semua, Berbayar, Gratis). Mendukung panah kiri dan kanan, Home, dan End.
 */
export function TabBar<T extends string>({
  label,
  tabs,
  value,
  onChange,
  className = "",
}: {
  label: string;
  tabs: { k: T; t: string; n?: number; badge?: ReactNode }[];
  value: T;
  onChange: (k: T) => void;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((x) => x.k === value);
    const to = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    onChange(tabs[to]!.k);
    refs.current[to]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={move} className={`-mx-5 flex gap-6 overflow-x-auto border-b border-line px-5 sm:mx-0 sm:px-0 ${className}`}>
      {tabs.map((t, i) => {
        const on = t.k === value;
        return (
          <button
            key={t.k}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.k)}
            className={`-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 pt-1 text-[14px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand ${on ? "border-brand font-medium text-text" : "border-transparent text-text-muted hover:text-text"}`}
          >
            {t.t}
            {t.n !== undefined && <span className="text-[12px] tabular-nums text-text-muted">{t.n}</span>}
            {t.badge}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Kelas satu chip filter (subtab): kotak bersudut 2px, sama dengan tombol dan input. Yang aktif terisi warna brand.
 * Dipakai di semua baris chip supaya bentuknya seragam; lencana status kecil tetap berbentuk pil.
 */
export const chipClass = (active: boolean) =>
  `inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-[2px] border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
    active ? "border-brand bg-brand text-on-dark" : "border-border-strong bg-surface text-text hover:bg-brand-soft"
  }`;

/** Baris chip filter (subtab). `n` = jumlah, tampil redup di sebelah teks. */
export function ChipBar<T extends string>({
  label,
  chips,
  value,
  onChange,
  className = "",
}: {
  label: string;
  chips: { k: T; t: string; n?: number; title?: string }[];
  value: T;
  onChange: (k: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap items-center gap-2 ${className}`}>
      {chips.map((c) => (
        <button key={c.k} type="button" title={c.title} aria-pressed={value === c.k} onClick={() => onChange(c.k)} className={chipClass(value === c.k)}>
          {c.t}
          {c.n !== undefined && <span className="ml-1.5 tabular-nums opacity-70">{c.n}</span>}
        </button>
      ))}
    </div>
  );
}
