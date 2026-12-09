"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, ChevronUp, ListFilter } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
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
  const lebar = (c: string) => {
    if (/^\d+(\.\d+)?px$/.test(c)) return parseFloat(c);
    const min = c.match(/^minmax\(\s*(\d+(?:\.\d+)?)px\s*,/); // minmax(120px,1fr): yang dihitung batas bawahnya
    return min ? parseFloat(min[1]!) : 150;
  };
  const sum = cols.reduce((n, c) => n + lebar(c), 0);
  return Math.ceil(sum + 16 * Math.max(0, cols.length - 1) + 48);
};

/**
 * Nomor urut di kiri tabel lewat penghitung CSS: pseudo-elemen ::before menjadi sel pertama tiap baris,
 * jadi pemakai tabel tidak perlu mengubah isi barisnya. Kolom nomor lebar tetap, ikut digeser bersama tabel.
 */
export const withNo = (widths: string) => `44px ${widths}`;
export const NO_RESET = "[counter-reset:baris]";
export const NO_ROW = "[counter-increment:baris] before:content-[var(--no,counter(baris))] before:tabular-nums before:text-text-muted";

/* ------------------------------------------------------------------ */
/* Kepala kolom: filter (kolom kategori) atau urut (kolom lain), plus halaman */
/* ------------------------------------------------------------------ */

const BULAN: Record<string, number> = {
  jan: 0, januari: 0, feb: 1, februari: 1, mar: 2, maret: 2, apr: 3, april: 3, mei: 4, jun: 5, juni: 5,
  jul: 6, juli: 6, agu: 7, agt: 7, agustus: 7, sep: 8, sept: 8, september: 8, okt: 9, oktober: 9, nov: 10, november: 10, des: 11, desember: 11,
};

/** Kunci urut dari teks sel: tanggal (id-ID), nominal Rupiah atau angka di depan teks, "Gratis" dan "Free" = 0; selain itu teks. */
function sortKey(raw: string): number | string {
  const t = raw.trim().toLowerCase();
  if (!t || t === "-") return "";
  if (/^(gratis|free)\b/.test(t)) return 0;
  const d = t.match(/^(?:[a-z]+,\s*)?(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})/);
  if (d && BULAN[d[2]!] !== undefined) return Date.UTC(Number(d[3]), BULAN[d[2]!]!, Number(d[1]));
  const n = t.match(/^-?(?:rp\s*)?(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)/);
  if (n) {
    const v = n[1]!;
    return Number(/^\d{1,3}(\.\d{3})+$/.test(v) ? v.replace(/\./g, "") : v.replace(",", ".")) * (t.startsWith("-") ? -1 : 1);
  }
  return t;
}

const cellText = (el: Element | undefined) => {
  if (!el) return "";
  const sel = el.querySelector("select");
  return (sel ? (sel.selectedOptions[0]?.text ?? "") : (el.textContent ?? "")).replace(/\s+/g, " ").trim();
};

const compare = (a: number | string, b: number | string) => {
  if (a === "" && b !== "") return 1; // sel kosong selalu di bawah
  if (b === "" && a !== "") return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "id", { numeric: true, sensitivity: "base" });
};

/** Kolom kategori (nilainya sedikit dan berulang) difilter dengan memilih nilai; kolom lain diurutkan. */
const KATEGORI = new Set([
  "Status", "Grade", "Kategori", "Kanal", "Sumber", "Jenis", "Metode", "Pengeluaran", "Pengiriman", "Kota",
  "Kegiatan", "Bukti", "Izin KB", "Penyelenggara", "Data lot", "Dari", "Isi",
]);

type SortState = { col: number; dir: 1 | -1 } | null;
type Filters = Record<number, string[]>;
type Info = { total: number; all: number; pages: number; page: number };

/**
 * Perilaku tabel lewat kepala kolom dan halaman:
 *  - kolom kategori (Status, Grade, Kategori, ...): klik membuka daftar nilai untuk difilter;
 *  - kolom lain: klik mengurutkan (teks A ke Z; angka, nominal, tanggal terbesar dulu; klik lagi membalik; ketiga kali mengembalikan);
 *  - kolom "No": urutan awal atau terbalik;
 *  - lebih dari `pageSize` baris: dibagi per halaman dengan tombol Sebelumnya dan Berikutnya.
 *
 * Semuanya lewat gaya CSS pada baris (`order`, `display`, dan `--no` untuk nomor), jadi DOM dan state React tidak disentuh.
 * Baris ditandai `data-sort-row`; tiap sel adalah anak langsung baris itu. Nomor mengikuti urutan awal baris yang lolos filter
 * dan berlanjut antarhalaman. Dipasang ulang bila isi tabel berubah (cari, tab, ubah status).
 */
export function useTableSort(head: string[], pageSize = 10) {
  const uid = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [sort, setSort] = useState<SortState>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [page, setPage] = useState(1);
  const [info, setInfo] = useState<Info>({ total: 0, all: 0, pages: 1, page: 1 });
  const [open, setOpen] = useState<{ col: number; x: number; y: number; values: string[] } | null>(null);
  const st = useRef({ sort, filters, page });
  const wrapper = useRef<HTMLElement | null>(null);

  const units = useCallback(() => {
    const root = ref.current;
    if (!root) return [];
    return [...root.querySelectorAll<HTMLElement>("[data-sort-row]")].map((row) => {
      let unit: HTMLElement = row;
      while (unit.parentElement && unit.parentElement !== root) unit = unit.parentElement;
      return { row, unit };
    });
  }, []);

  const apply = useCallback(() => {
    const list = units();
    const { sort: so, filters: fl, page: pg } = st.current;
    const vis = list.filter(({ row }) => Object.entries(fl).every(([c, vals]) => vals.includes(cellText(row.children[Number(c) - 1]))));
    // nomor: urutan awal di antara baris yang lolos filter, berlanjut antarhalaman
    vis.forEach(({ row }, n) => row.style.setProperty("--no", `"${n + 1}"`));
    const keyed = vis.map((x, i) => ({ ...x, i, k: so ? (so.col === 0 ? i : sortKey(cellText(x.row.children[so.col - 1]))) : i }));
    if (so) keyed.sort((a, b) => so.dir * compare(a.k, b.k) || a.i - b.i);
    const pages = Math.max(1, Math.ceil(keyed.length / pageSize));
    const cur = Math.min(pg, pages);
    const show = new Set(keyed.slice((cur - 1) * pageSize, cur * pageSize).map((x) => x.unit));
    list.forEach(({ unit }) => (unit.style.display = show.has(unit) ? "" : "none"));
    keyed.forEach((x, rank) => (x.unit.style.order = String(rank + 1)));
    list.filter(({ row }) => !vis.some((v) => v.row === row)).forEach(({ unit }) => (unit.style.order = ""));
    if (cur !== pg) {
      st.current.page = cur;
      setPage(cur);
    }
    setInfo((o) => (o.total === keyed.length && o.all === list.length && o.pages === pages && o.page === cur ? o : { total: keyed.length, all: list.length, pages, page: cur }));
  }, [units, pageSize]);

  useLayoutEffect(() => {
    st.current = { sort, filters, page };
    apply();
  }, [sort, filters, page, apply]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
    };
    const mo = new MutationObserver(run);
    mo.observe(root, { childList: true, subtree: true, characterData: true });
    root.addEventListener("change", run);
    return () => {
      mo.disconnect();
      root.removeEventListener("change", run);
      cancelAnimationFrame(raf);
    };
  }, [apply]);

  // tutup daftar filter: klik di luar, Escape, atau tabel digulir
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element | null)?.closest?.("[data-filter-pop]")) setOpen(null);
    };
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", off);
    window.addEventListener("scroll", off, true);
    return () => {
      document.removeEventListener("pointerdown", off);
      document.removeEventListener("keydown", off);
      window.removeEventListener("scroll", off, true);
    };
  }, [open]);

  // buka daftar filter di bawah header yang diklik, dengan nilai unik dari seluruh baris
  const openFilter = (col: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const rows = el.closest("[data-table-root]")?.querySelectorAll("[data-sort-row]") ?? [];
    const values = [...new Set([...rows].map((row) => cellText(row.children[col - 1])).filter(Boolean))].sort((x, y) => x.localeCompare(y, "id", { numeric: true }));
    setOpen({ col, x: Math.max(8, Math.min(r.left, window.innerWidth - 248)), y: r.bottom + 6, values });
  };

  const clickSort = (col: number) => {
    // kolom angka atau tanggal mulai dari terbesar; kolom teks mulai dari A ke Z
    const first = (): 1 | -1 => {
      if (col === 0) return -1;
      const ks = units().map(({ row }) => sortKey(cellText(row.children[col - 1])));
      const filled = ks.filter((k) => k !== "");
      return filled.length && filled.every((k) => typeof k === "number") ? -1 : 1;
    };
    setPage(1);
    setSort((cur) => (!cur || cur.col !== col ? { col, dir: first() } : cur.dir === first() ? { col, dir: (first() * -1) as 1 | -1 } : null));
  };

  const toggleValue = (col: number, v: string, all: string[]) => {
    setPage(1);
    setFilters((cur) => {
      const now = cur[col] ?? all;
      const next = now.includes(v) ? now.filter((x) => x !== v) : [...now, v];
      const out = { ...cur };
      if (next.length === all.length) delete out[col];
      else out[col] = next;
      return out;
    });
  };

  const activeCount = Object.keys(filters).length;
  const clearAll = () => {
    setPage(1);
    setFilters({});
  };

  const headers = ["No", ...head].map((h, i) => {
    const iconCls = "size-3.5 shrink-0 transition-opacity";
    const btn = "group inline-flex items-center gap-1 rounded-[2px] text-left transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
    if (!h) return <span key={`${h}-${i}`} />;
    if (i > 0 && KATEGORI.has(h)) {
      const sel = filters[i];
      const isOpen = open?.col === i;
      return (
        <span key={`${h}-${i}`}>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-label={`Filter menurut ${h}${sel ? `, ${sel.length} nilai dipilih` : ""}`}
            data-filter-pop=""
            onClick={(e) => (isOpen ? setOpen(null) : openFilter(i, e.currentTarget))}
            className={`${btn} ${sel ? "text-text" : ""}`}
          >
            {h}
            <ListFilter aria-hidden="true" className={`${iconCls} ${sel ? "text-brand" : "opacity-40 group-hover:opacity-100"}`} strokeWidth={2} />
            {sel && <span className="rounded-full bg-brand px-1.5 text-[10px] leading-4 text-on-dark tabular-nums">{sel.length}</span>}
          </button>
          {isOpen && (
            <div
              data-filter-pop=""
              role="dialog"
              aria-label={`Filter ${h}`}
              className="fixed z-[60] w-[240px] rounded-[2px] border border-border bg-card p-3 text-[13px] font-normal text-text shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
              style={{ left: open!.x, top: open!.y }}
            >
              <p className="mb-2 text-[12px] font-medium text-text-muted">Tampilkan {h.toLowerCase()}</p>
              <ul className="flex max-h-[220px] flex-col gap-0.5 overflow-y-auto">
                {open!.values.map((v, k) => {
                  const on = (sel ?? open!.values).includes(v);
                  return (
                    <li key={v}>
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-[2px] px-1.5 py-1.5 hover:bg-brand-soft">
                        <input type="checkbox" checked={on} onChange={() => toggleValue(i, v, open!.values)} className="size-4 accent-[#16746a]" id={`${uid}-${i}-${k}`} />
                        <span className="min-w-0 break-words">{v}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                disabled={!sel}
                onClick={() => {
                  setPage(1);
                  setFilters((cur) => {
                    const out = { ...cur };
                    delete out[i];
                    return out;
                  });
                }}
                className="mt-2 text-[12px] font-medium text-brand underline underline-offset-4 disabled:opacity-40"
              >
                Tampilkan semua
              </button>
            </div>
          )}
        </span>
      );
    }
    const on = sort?.col === i;
    const Icon = !on ? ChevronsUpDown : sort!.dir === 1 ? ChevronUp : ChevronDown;
    return (
      <span key={`${h}-${i}`} aria-sort={on ? (sort!.dir === 1 ? "ascending" : "descending") : undefined}>
        <button
          type="button"
          onClick={() => clickSort(i)}
          aria-label={`Urutkan menurut ${h}${on ? (sort!.dir === 1 ? ", sekarang naik" : ", sekarang turun") : ""}`}
          className={`${btn} ${on ? "text-text" : ""}`}
        >
          {h}
          <Icon aria-hidden="true" className={`${iconCls} ${on ? "text-brand" : "opacity-40 group-hover:opacity-100"}`} strokeWidth={2} />
        </button>
      </span>
    );
  });

  // Pager: muncul bila baris lebih banyak dari satu halaman, atau ada filter aktif
  const showFooter = info.pages > 1 || activeCount > 0;
  const from = info.total ? (info.page - 1) * pageSize + 1 : 0;
  const to = Math.min(info.total, info.page * pageSize);
  const nums = (() => {
    const { pages, page: cur } = info;
    if (pages <= 7) return Array.from({ length: pages }, (_, k) => k + 1);
    const set = new Set([1, pages, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= pages));
    const out: (number | "...")[] = [];
    [...set].sort((a, b) => a - b).forEach((n, k, arr) => {
      if (k && n - arr[k - 1]! > 1) out.push("...");
      out.push(n);
    });
    return out;
  })();
  const pbtn = "grid h-9 min-w-9 place-items-center rounded-[2px] border border-border-strong px-2.5 text-[13px] font-medium tabular-nums transition-colors hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-40";
  const footer = showFooter ? (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-3 text-[13px]">
      <p role="status" className="text-text-muted">
        {info.total === 0
          ? "Tidak ada baris yang cocok dengan filter."
          : `Menampilkan ${from} sampai ${to} dari ${info.total}${info.total !== info.all ? ` (total ${info.all})` : ""}.`}
        {activeCount > 0 && (
          <>
            {" "}
            <button type="button" onClick={clearAll} className="font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
              Hapus filter
            </button>
          </>
        )}
      </p>
      {info.pages > 1 && (
        <nav aria-label="Halaman tabel" className="flex flex-wrap items-center gap-1.5">
          <button type="button" className={`${pbtn} !inline-flex !items-center gap-1`} disabled={info.page <= 1} onClick={() => setPage(info.page - 1)}>
            <ChevronLeft aria-hidden="true" className="size-4" strokeWidth={2} />
            Sebelumnya
          </button>
          {nums.map((n, k) =>
            n === "..." ? (
              <span key={`e${k}`} aria-hidden="true" className="px-1 text-text-muted">
                ...
              </span>
            ) : (
              <button key={n} type="button" aria-current={n === info.page ? "page" : undefined} aria-label={`Halaman ${n}`} onClick={() => setPage(n)} className={`${pbtn} ${n === info.page ? "!border-brand !bg-brand !text-on-dark" : ""}`}>
                {n}
              </button>
            ),
          )}
          <button type="button" className={`${pbtn} !inline-flex !items-center gap-1`} disabled={info.page >= info.pages} onClick={() => setPage(info.page + 1)}>
            Berikutnya
            <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2} />
          </button>
        </nav>
      )}
    </div>
  ) : null;

  void wrapper;
  return { ref, headers, footer };
}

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
  const { ref, headers, footer } = useTableSort(head);
  return (
    <div className={`${panel} overflow-hidden ${NO_RESET}`}>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
        <div ref={ref} data-table-root="" className="flex flex-col" style={{ minWidth: tableMin(withNo(widths)) }}>
          <div
            className={`order-first grid items-center gap-4 rounded-[2px] bg-brand-soft/50 px-6 py-3 text-[12px] font-medium text-text-muted ${CELL_FIT}`}
            style={{ gridTemplateColumns: withNo(widths) }}
          >
            {headers}
          </div>
          {children}
        </div>
      </div>
      {footer}
    </div>
  );
}

export function Row({ widths, children }: { widths: string; children: ReactNode }) {
  return (
    <div
      data-sort-row=""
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
