"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";

/**
 * Halaman untuk katalog kartu (lot, produk, workshop). Satu halaman paling banyak `ROWS` baris,
 * jadi jumlah kartu per halaman = jumlah kolom pada lebar layar saat ini x ROWS. Kolom mengikuti kelas grid halaman
 * (sm: 2, lg: 3, xl: 4), dibaca lewat matchMedia supaya tetap pas saat layar diputar atau diubah ukurannya.
 */
export const ROWS = 3;

type Cols = { sm: number; lg: number; xl?: number };
const QUERIES = ["(min-width: 640px)", "(min-width: 1024px)", "(min-width: 1280px)"] as const;

export function useGridColumns({ sm, lg, xl = lg }: Cols) {
  const read = () => {
    if (typeof window === "undefined") return xl;
    const [a, b, c] = QUERIES.map((q) => window.matchMedia(q).matches);
    return c ? xl : b ? lg : a ? sm : 1;
  };
  return useSyncExternalStore(
    (cb) => {
      const ms = QUERIES.map((q) => window.matchMedia(q));
      ms.forEach((m) => m.addEventListener("change", cb));
      return () => ms.forEach((m) => m.removeEventListener("change", cb));
    },
    read,
    // server: lebar terbesar, supaya HTML statis memuat halaman pertama selengkap mungkin
    () => xl,
  );
}

/**
 * Bagi daftar jadi halaman. `resetKey` berubah (cari, filter, tab) -> kembali ke halaman 1.
 * Mengembalikan [anchor, halaman]; `anchor` dipasang di atas daftar: ganti halaman menggulir ke sana.
 */
export function usePaged<T>(items: T[], size: number, resetKey: string) {
  const [st, setSt] = useState({ key: resetKey, page: 1 });
  const anchor = useRef<HTMLDivElement>(null);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(st.key === resetKey ? st.page : 1, pages);
  const go = (n: number) => {
    setSt({ key: resetKey, page: Math.max(1, Math.min(pages, n)) });
    anchor.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  return [
    anchor,
    {
    page,
    pages,
    total: items.length,
    from: items.length ? (page - 1) * size + 1 : 0,
    to: Math.min(items.length, page * size),
    slice: items.slice((page - 1) * size, page * size),
    go,
    },
  ] as const;
}

const pbtn =
  "!inline-flex h-9 min-w-9 !items-center place-items-center justify-center gap-1 rounded-[2px] border border-border-strong px-2.5 text-[13px] font-medium tabular-nums transition-colors hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-40";

/** Tombol halaman: Sebelumnya, nomor, Berikutnya. Tidak tampil bila hanya satu halaman. */
export function Pager({ page, pages, from, to, total, go, noun }: { page: number; pages: number; from: number; to: number; total: number; go: (n: number) => void; noun: string }) {
  if (pages <= 1) return null;
  const nums: (number | "...")[] = [];
  if (pages <= 7) for (let n = 1; n <= pages; n++) nums.push(n);
  else {
    const set = [...new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
    set.forEach((n, k) => {
      if (k && n - set[k - 1]! > 1) nums.push("...");
      nums.push(n);
    });
  }
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[13px]">
      <p role="status" className="text-text-muted">
        Menampilkan {from} sampai {to} dari {total} {noun}.
      </p>
      <nav aria-label={`Halaman ${noun}`} className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={pbtn} disabled={page <= 1} onClick={() => go(page - 1)}>
          <ChevronLeft aria-hidden="true" className="size-4" strokeWidth={2} />
          Sebelumnya
        </button>
        {nums.map((n, k) =>
          n === "..." ? (
            <span key={`e${k}`} aria-hidden="true" className="px-1 text-text-muted">
              ...
            </span>
          ) : (
            <button
              key={n}
              type="button"
              aria-label={`Halaman ${n}`}
              aria-current={n === page ? "page" : undefined}
              onClick={() => go(n)}
              className={`${pbtn} ${n === page ? "!border-brand !bg-brand !text-on-dark" : ""}`}
            >
              {n}
            </button>
          ),
        )}
        <button type="button" className={pbtn} disabled={page >= pages} onClick={() => go(page + 1)}>
          Berikutnya
          <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2} />
        </button>
      </nav>
    </div>
  );
}

/** Tombol muat tambahan dari server: daftar publik hanya dibaca per 24 dokumen untuk menghemat kuota baca. */
export function LoadMore({ hasMore, onMore, noun }: { hasMore: boolean; onMore: () => void; noun: string }) {
  if (!hasMore) return null;
  return (
    <div className="mt-6 flex flex-col items-start gap-2">
      <button type="button" onClick={onMore} className="h-11 rounded-[2px] border border-border-strong px-6 text-[14px] font-medium transition-colors hover:bg-brand-soft">
        Muat {noun} lainnya
      </button>
      <p className="text-[12px] text-text-muted">Yang tampil baru sebagian. Pencarian hanya mencari di antara yang sudah dimuat.</p>
    </div>
  );
}
