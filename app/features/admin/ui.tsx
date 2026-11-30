"use client";

import { ArrowLeft, Search } from "lucide-react";
import { m as motion } from "motion/react";
import Link from "next/link";
import { type ReactNode, useId, useState } from "react";
import { useSafeReducedMotion } from "../../components/motion/useSafeReducedMotion";
import { inputBox, panel } from "../../components/ui/styles";
import { CELL_FIT, NO_RESET, NO_ROW, tableMin, useTableSort, withNo } from "../../components/ui/table";

const EASE = [0.16, 1, 0.3, 1] as const;

export function PageHead({ title, desc, action }: { title: string; desc?: string; action?: ReactNode }) {
  const reduce = useSafeReducedMotion();
  return (
    <motion.header
      className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE }}
    >
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[clamp(30px,3.4vw,42px)] leading-[1.08] tracking-[-0.03em]">{title}</h1>
        {desc && <p className="max-w-[680px] text-[15px] leading-[22px] text-text-muted">{desc}</p>}
      </div>
      {action}
    </motion.header>
  );
}

export const back = (href: string, label: string) => (
  <Link href={href} className="flex w-fit items-center gap-1.5 text-[13px] font-medium text-brand hover:text-brand-hover">
    <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={2} />
    {label}
  </Link>
);

/** Kartu dengan judul, dipakai di halaman detail dan ringkasan. */
export function Card({ title, desc, aside, children, className = "" }: { title: string; desc?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={`${panel} flex flex-col gap-4 p-6 ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-[20px] leading-[1.15] tracking-[-0.02em]">{title}</h2>
          {desc && <p className="text-[13px] leading-5 text-text-muted">{desc}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export const Kv = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="flex justify-between gap-6 text-[14px] leading-[18px]">
    <dt className="shrink-0 text-text-muted">{k}</dt>
    <dd className="text-right font-medium">{v || "-"}</dd>
  </div>
);

/** Bar alat tabel: kotak cari, chip filter, dan pilihan urutan. */
export function Toolbar({
  q,
  onQ,
  chips,
  chip,
  onChip,
  sort,
  onSort,
  sorts,
  shown,
  total,
  label,
}: {
  q: string;
  onQ: (v: string) => void;
  chips: { v: string; t: string; n: number }[];
  chip: string;
  onChip: (v: string) => void;
  sort: string;
  onSort: (v: string) => void;
  sorts: { v: string; t: string }[];
  shown: number;
  total: number;
  label: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor={`${id}-q`} className="sr-only">
            Cari {label}
          </label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted" strokeWidth={1.8} />
          <input id={`${id}-q`} type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder={`Cari ${label}`} className={`${inputBox} pl-10`} />
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-s`} className="text-[13px] text-text-muted">
            Urutkan
          </label>
          <select id={`${id}-s`} value={sort} onChange={(e) => onSort(e.target.value)} className={`${inputBox} w-auto pr-8`}>
            {sorts.map((s) => (
              <option key={s.v} value={s.v}>
                {s.t}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter status">
        {chips.map((c) => (
          <button
            key={c.v}
            type="button"
            aria-pressed={chip === c.v}
            onClick={() => onChip(c.v)}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${chip === c.v ? "bg-brand text-on-dark" : "bg-card text-text hover:bg-brand-soft"}`}
          >
            {c.t} <span className="tabular-nums opacity-70">{c.n}</span>
          </button>
        ))}
        <span role="status" className="ml-auto text-[13px] text-text-muted">
          {shown} dari {total}
        </span>
      </div>
    </div>
  );
}

export type Row = { id: string; href: string; cells: ReactNode[]; /** sel aksi (mis. StatusSelect); kolom "Aksi" muncul bila ada baris yang punya */ actions?: ReactNode };

const ACTION_W = "190px";

/**
 * Tabel baris-tautan: klik baris membuka halaman detail, dan sel aksi di ujung kanan bisa dipakai tanpa membuka detail.
 * Tautan hanya membungkus sel pertama dan diperluas ke seluruh baris (after:inset-0), supaya tombol aksi tidak berada di dalam tautan.
 */
export function LinkTable({ head, widths, rows, label, empty, actionHead = "Status" }: { head: string[]; widths: string; rows: Row[]; label: string; empty: string; actionHead?: string }) {
  const reduce = useSafeReducedMotion();
  const hasAct = rows.some((r) => r.actions);
  const cols = hasAct ? `${widths} ${ACTION_W}` : widths;
  // panel admin: halaman baru setelah 15 baris
  const { ref, headers, footer } = useTableSort([...head, ...(hasAct ? [actionHead] : [])], 15);
  return (
    <div className={`${panel} overflow-hidden ${NO_RESET}`}>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
        <div ref={ref} data-table-root="" className="flex flex-col" style={{ minWidth: tableMin(withNo(cols)) }}>
          <div className={`order-first grid items-center gap-4 bg-brand-soft/50 px-6 py-3 text-[12px] font-medium text-text-muted ${CELL_FIT}`} style={{ gridTemplateColumns: withNo(cols) }}>
            {headers}
          </div>
          {rows.length === 0 ? (
            <p className="px-6 py-10 text-[14px] text-text-muted">{empty}</p>
          ) : (
            rows.map((r, i) => (
              <motion.div
                key={r.id}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE, delay: reduce ? 0 : Math.min(i, 10) * 0.04 }}
              >
                <div
                  data-sort-row=""
                  className={`relative grid items-center gap-4 border-t border-line px-6 py-4 text-[14px] transition-colors focus-within:bg-brand-soft/40 hover:bg-brand-soft/40 ${NO_ROW}`}
                  style={{ gridTemplateColumns: withNo(cols) }}
                >
                  {r.cells.map((c, k) => (
                    <span key={k} className="min-w-0">
                      {k === 0 ? (
                        <Link href={r.href} className="block after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand">
                          {c}
                        </Link>
                      ) : (
                        c
                      )}
                    </span>
                  ))}
                  {hasAct && <span className="relative z-10 min-w-0">{r.actions}</span>}
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>
      {footer}
    </div>
  );
}

const SELECT_TONE = {
  ok: "border-transparent bg-brand-soft text-brand",
  wait: "border-transparent bg-warn-soft text-text",
  idle: "border-border-strong bg-card text-text-muted",
};

/**
 * Pilihan status ringkas untuk satu baris tabel: memilih langsung menerapkan. Warnanya mengikuti status sekarang,
 * jadi satu kolom ini sekaligus penanda status dan tombol ubah.
 */
export function StatusSelect({ label, value, options, onChange, tone = "idle" }: { label: string; value: string; options: { v: string; t: string }[]; onChange: (v: string) => void; tone?: "ok" | "wait" | "idle" }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`h-9 w-full rounded-[2px] border px-2.5 text-[13px] font-medium transition-colors hover:brightness-95 ${SELECT_TONE[tone]}`}>
      {options.map((o) => (
        <option key={o.v} value={o.v}>
          {o.t}
        </option>
      ))}
    </select>
  );
}

/**
 * Pengubah status manual di halaman detail: pilih status, isi catatan bila statusnya perlu alasan, lalu terapkan.
 * Dipakai untuk verifikasi UMKM dan pabrik, status akun Pengguna, dan tahap pesanan.
 */
export function StatusEditor({
  options,
  value,
  noteOn,
  noteLabel,
  noteHint,
  onApply,
}: {
  options: { v: string; t: string }[];
  value: string;
  /** status yang perlu catatan (mis. perlu revisi, ditangguhkan) */
  noteOn?: string;
  noteLabel?: string;
  noteHint?: string;
  onApply: (v: string, note: string) => void;
}) {
  const id = useId();
  const [sel, setSel] = useState(value);
  const [prev, setPrev] = useState(value);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  // status berubah dari luar (mis. lewat tabel): ikuti
  if (prev !== value) {
    setPrev(value);
    setSel(value);
  }
  const needNote = noteOn !== undefined && sel === noteOn;
  const same = sel === value && !needNote;
  const apply = () => {
    onApply(sel, note);
    setMsg(`Status diubah ke ${options.find((o) => o.v === sel)?.t ?? sel}.`);
    setNote("");
  };
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Pilih status" className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={sel === o.v}
            onClick={() => {
              setSel(o.v);
              setMsg("");
            }}
            className={`rounded-[2px] border px-3.5 py-2 text-[13px] font-medium transition-colors ${sel === o.v ? "border-brand bg-brand text-on-dark" : "border-border-strong hover:bg-brand-soft"}`}
          >
            {o.t}
            {value === o.v && <span className="ml-1.5 text-[11px] font-normal opacity-80">sekarang</span>}
          </button>
        ))}
      </div>
      {needNote && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-n`} className="text-[13px] font-medium">
            {noteLabel ?? "Catatan"}
          </label>
          <textarea id={`${id}-n`} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={noteHint} className={`${inputBox} h-auto resize-y py-3 leading-5`} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={apply} disabled={same} className="h-11 rounded-[2px] bg-brand px-5 text-[14px] font-medium text-surface transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50">
          Terapkan status
        </button>
        <p role="status" aria-live="polite" className="text-[13px] text-text-muted">
          {msg}
        </p>
      </div>
    </div>
  );
}

/** Saring dan urutkan daftar dengan cari teks bebas dan satu filter status. */
export function filterRows<T>(items: T[], q: string, chip: string, text: (t: T) => string, status: (t: T) => string) {
  const k = q.trim().toLowerCase();
  return items.filter((t) => (chip === "semua" || status(t) === chip) && (!k || text(t).toLowerCase().includes(k)));
}
