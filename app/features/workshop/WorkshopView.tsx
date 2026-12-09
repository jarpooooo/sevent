"use client";

import { AnimatePresence, m as motion } from "motion/react";
import { useMemo, useState } from "react";
import { useDebounced } from "../../lib/useDebounced";
import { Pager, ROWS, useGridColumns, usePaged } from "../../components/ui/paging";
import { Icon } from "../../components/ui/icons";
import { usePengguna } from "../auth/pengguna";
import { NO_TICKETS, useToday, useWorkshops, useWorkshopsReady } from "./store";
import { TableSkeleton } from "../../components/ui/Skeleton";
import { EASE, VerifyBanner, WorkshopCard } from "./ui";
import { chipClass } from "../../components/ui/tabs";
import { PAY_NOTE } from "../../lib/pay-note";

type Filter = "semua" | "buka" | "gratis";
const FILTERS: [Filter, string][] = [
  ["semua", "Semua workshop"],
  ["buka", "Masih buka"],
  ["gratis", "Gratis"],
];

const box = "border border-border bg-card/60";

/** Katalog workshop offline dari UMKM (POV Pengguna dan tamu). */
export default function WorkshopView() {
  const all = useWorkshops();
  const ready = useWorkshopsReady();
  const tickets = NO_TICKETS; // kursi tersisa sudah ada di workshop.sold, riwayat tiket tidak perlu dibaca
  const me = usePengguna();
  const [filter, setFilter] = useState<Filter>("semua");
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const today = useToday();

  const list = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return [...all]
      .filter((w) => (filter === "buka" ? w.status === "buka" && w.date >= today : filter === "gratis" ? w.price === 0 : true))
      .filter((w) => !s || `${w.title} ${w.organizer} ${w.venue} ${w.address}`.toLowerCase().includes(s))
      // yang masih bisa diikuti dulu, lalu tanggal terdekat
      .sort((a, b) => Number(a.status !== "buka" || a.date < today) - Number(b.status !== "buka" || b.date < today) || a.date.localeCompare(b.date));
  }, [all, filter, dq, today]);

  const cols = useGridColumns({ sm: 2, lg: 3 });
  const [anchor, paged] = usePaged(list, cols * ROWS, `${filter}|${dq}`);

  return (
    <section aria-label="Workshop" className="pt-[72px]">
      <div className="mx-auto max-w-page px-5 pb-16 sm:px-10 lg:px-16">
        <div className="flex flex-col gap-3.5 pb-2 pt-8 lg:pt-11">
          <p className="flex w-fit items-center gap-2 rounded-full bg-brand-soft py-[9px] pl-3 pr-3.5 text-[13px] font-medium text-brand">
            <Icon name="map-pin" size={13} />
            Offline, di tempat penyelenggara
          </p>
          <h1 className="font-display text-[clamp(36px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Workshop</h1>
          <p className="max-w-[620px] text-[16px] leading-6 text-text-muted">
            Belajar menjahit dan mengolah sisa kain langsung dari UMKM. Beli tiket di sini, lalu tunjukkan receipt di lokasi.
          </p>
        </div>

        {me && !me.verifiedAt && <VerifyBanner className="mt-6" />}

        <div className="flex flex-col gap-4 pt-8 lg:flex-row lg:items-center lg:justify-between">
          <div role="group" aria-label="Saring workshop" className="-mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:px-0">
            {FILTERS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className={chipClass(filter === id)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className={`${box} flex h-11 min-w-0 items-center gap-2.5 rounded-[2px] px-4 focus-within:border-brand lg:min-w-[420px]`}>
            <Icon name="search" size={14} className="shrink-0 text-text-muted" />
            <span className="sr-only">Cari workshop</span>
            <input
              type="search"
              autoComplete="off"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari workshop, UMKM, atau tempat"
              className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-text-placeholder"
            />
          </label>
        </div>

        <p role="status" className="pt-5 text-[12px] tabular-nums text-text-muted">
          {list.length} workshop
        </p>

        <div ref={anchor} className="scroll-mt-24 pt-4">
          {!ready && !list.length ? (
            <div className="min-h-[70svh]"><TableSkeleton rows={6} label="Memuat workshop" /></div>
          ) : list.length > 0 ? (
            <motion.ul layout className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout" initial={false}>
                {paged.slice.map((w, i) => (
                  <motion.li
                    key={w.id}
                    layout="position"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  >
                    <WorkshopCard w={w} tickets={tickets} index={i} today={today} aboveFold={i < 3} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          ) : (
            <div className="max-w-[460px] py-10">
              <h2 className="font-display text-[28px] tracking-[-0.02em]">Belum ada workshop yang cocok.</h2>
              <p className="mt-3 text-[16px] leading-6 text-text-muted">Coba saringan lain atau hapus kata pencarianmu.</p>
              <button
                type="button"
                onClick={() => {
                  setFilter("semua");
                  setQ("");
                }}
                className="mt-6 rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
              >
                Tampilkan semua workshop
              </button>
            </div>
          )}
          <Pager {...paged} noun="workshop" />
        </div>

        <p className="pt-12 text-[12px] text-text-muted">{PAY_NOTE}</p>
      </div>
    </section>
  );
}
