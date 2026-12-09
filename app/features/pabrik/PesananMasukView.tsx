"use client";

import { ClipboardCheck, Truck } from "lucide-react";
import { AnimatePresence, m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useDebounced } from "../../lib/useDebounced";
import MosaicLoop from "../../components/mosaic/MosaicLoop";
import { Icon } from "../../components/ui/icons";
import { Row, StatusPill, Table } from "../../components/ui/table";
import { type Grade, GRADE_HELP, PENGELUARAN_LABEL, type PengeluaranStatus } from "../../lib/domain/types";
import { num, rupiah, waktu } from "../../lib/format";
import { type Incoming, STATUS_LABEL, useIncoming } from "./incoming";
import { expireLotOrders } from "../umkm/pesanan/orders";
import { chipClass } from "../../components/ui/tabs";

const EASE = [0.16, 1, 0.3, 1] as const;
const W = "96px 148px minmax(110px,1fr) minmax(110px,1.2fr) 56px 86px 104px 172px 200px";

const tone = (s: Incoming["status"], batal = false) => (batal ? "idle" : s === 0 ? "wait" : s === 5 ? "idle" : "ok");
const lockTone = (l: PengeluaranStatus) => (l === "terpenuhi" ? "ok" : l === "draf" ? "idle" : "wait");

type Tab = "semua" | "berbayar" | "free";
const TABS: { id: Tab; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "berbayar", label: "Berbayar" },
  { id: "free", label: "Free" },
];
/** Grade per tab: berbayar A dan B, free C sampai E (Perca gratis). */
const GRADES_OF: Record<Tab, Grade[]> = { semua: ["A", "B", "C", "D", "E"], berbayar: ["A", "B"], free: ["C", "D", "E"] };

const COPY: Record<Tab, { place: string; title: string; text: string }> = {
  semua: {
    place: "Pesanan UMKM atas lotmu",
    title: "Pesanan masuk",
    text: "Pesanan berbayar (Grade A dan B) dan pesanan gratis (Grade C sampai E) dari UMKM. Pilih tab untuk memisahkannya.",
  },
  berbayar: {
    place: "Grade A dan B, berbayar",
    title: "Pesanan berbayar",
    text: "UMKM membayar lewat Midtrans. Setelah pembayaran masuk, siapkan barang, lalu tandai siap diambil atau dikirim. Potongan marketplace 5% diambil dari penjualan pabrik.",
  },
  free: {
    place: "Grade C, D, dan E, Perca gratis",
    title: "Pesanan free",
    text: "Lot Perca gratis dipesan UMKM tanpa pembayaran: material Rp0, tanpa potongan marketplace, diantar pabrik. Siapkan dan kirim seperti biasa.",
  },
};

function Action({ o }: { o: Incoming }) {
  if (o.batal) return <span className="text-[13px] text-text-muted">Dibatalkan, stok kembali</span>;
  if (o.status === 5) return <span className="text-[13px] text-text-muted">{o.gratis ? "Selesai, tanpa potongan marketplace" : "Potongan marketplace 5% tercatat"}</span>;
  if (o.status === 4) return <span className="text-[13px] text-text-muted">Masa komplain 48 jam</span>;
  if (o.status === 3) {
    return (
      <span className="text-[13px] text-text-muted">
        {o.pickup === "ambil" ? "Menunggu konfirmasi UMKM" : "Diantar, menunggu konfirmasi UMKM"}
      </span>
    );
  }
  if (o.status === 0) {
    return (
      <Link href={`/pesanan-masuk/detail?id=${encodeURIComponent(o.id)}`} className="text-[13px] text-text-muted underline underline-offset-4 hover:text-text">
        Menunggu pembayaran
      </Link>
    );
  }
  if (!o.live) return null;
  return (
    <Link
      href={`/pesanan-masuk/detail?id=${encodeURIComponent(o.id)}`}
      className="inline-flex h-10 items-center gap-1.5 rounded-[2px] border border-brand px-4 text-[13px] font-semibold text-brand transition-colors hover:bg-brand-soft"
    >
      {o.status === 1 ? <ClipboardCheck aria-hidden="true" className="size-4" strokeWidth={1.9} /> : <Truck aria-hidden="true" className="size-4" strokeWidth={1.9} />}
      {o.status === 1 ? "Siapkan pesanan" : o.pickup === "ambil" ? "Kelola, siap diambil" : "Kelola, kirim"}
    </Link>
  );
}

const box = "border border-border bg-card/60";

/**
 * Pesanan masuk pabrik. Kepala dan tab mengikuti katalog UMKM (banner mosaik, tab bergaris bawah, chip grade):
 * tab Semua, Berbayar (Grade A dan B), dan Free (Grade C sampai E, Perca gratis).
 */
export default function PesananMasukView() {
  const all = useIncoming();
  // pesanan yang lewat batas bayar dibatalkan otomatis saat daftar terbuka, hanya dipicu jika daftar pesanan terbuka berubah
  const openKey = useMemo(() => all.filter((r) => !r.batal && r.status === 0).map((r) => r.id).join("|"), [all]);
  useEffect(() => {
    if (!openKey) return;
    void expireLotOrders();
  }, [openKey]);
  const [tab, setTab] = useState<Tab>("semua");
  const [grade, setGrade] = useState<"semua" | Grade>("semua");
  const [query, setQuery] = useState("");
  const dq = useDebounced(query);

  const counts = useMemo(() => ({ semua: all.length, berbayar: all.filter((r) => !r.gratis).length, free: all.filter((r) => r.gratis).length }), [all]);
  const rows = useMemo(() => {
    const q = dq.trim().toLowerCase();
    return all
      .filter((r) => (tab === "semua" ? true : tab === "free" ? r.gratis : !r.gratis))
      .filter((r) => grade === "semua" || r.grade === grade)
      .filter((r) => !q || `${r.id} ${r.buyer} ${r.lot}`.toLowerCase().includes(q));
  }, [all, tab, grade, dq]);

  const pick = (t: Tab) => {
    setTab(t);
    if (grade !== "semua" && !GRADES_OF[t].includes(grade)) setGrade("semua");
  };
  const copy = COPY[tab];

  return (
    <section aria-label="Pesanan masuk" className="pt-[72px]">
      <div className="mx-auto max-w-page px-5 pb-10 sm:px-10 lg:px-16">
        {/* Kepala + banner mosaik, sama dengan katalog UMKM */}
        <div className="flex flex-col gap-8 pb-2 pt-8 lg:flex-row lg:items-start lg:justify-between lg:pt-11">
          <div className="flex min-w-0 flex-col items-start gap-3.5">
            <p className="flex items-center gap-2 rounded-full bg-brand-soft py-[9px] pl-3 pr-3.5 text-[13px] font-medium text-brand">
              <Icon name="map-pin" size={13} />
              {copy.place}
            </p>
            <h1 className="font-display overflow-hidden pb-1 text-[clamp(36px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={tab}
                  className="block"
                  initial={{ y: "100%" }}
                  animate={{ y: "0%", transition: { duration: 0.6, ease: EASE } }}
                  exit={{ y: "-100%", transition: { duration: 0.25 } }}
                >
                  {copy.title}
                </motion.span>
              </AnimatePresence>
            </h1>
            <p className="max-w-[560px] text-[16px] leading-6 text-text-muted">{copy.text}</p>
          </div>

          <div aria-hidden="true" className="relative h-[110px] w-full shrink-0 overflow-hidden rounded-[2px] bg-inverse sm:h-[150px] lg:w-[600px]">
            <Image src="/images/gudang.webp" alt="" fill loading="eager" sizes="(min-width: 1024px) 600px, 92vw" className="object-cover" style={{ objectPosition: "50% 55%" }} />
            <MosaicLoop cols={6} rows={2} seed={41} line={1} slow={1.1} className="absolute inset-0" />
          </div>
        </div>

        {/* Tab + cari */}
        <div className="flex flex-col gap-4 pt-8 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Jenis pesanan" className="-mx-5 flex shrink-0 items-center gap-6 overflow-x-auto px-5 sm:mx-0 sm:px-0">
            {TABS.map(({ id, label }) => {
              const on = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => pick(id)}
                  className={`relative flex shrink-0 items-center gap-1.5 whitespace-nowrap pb-2 text-[14px] transition-colors ${on ? "font-medium text-text" : "text-text-muted hover:text-text"}`}
                >
                  {label}
                  <span className="text-[12px] tabular-nums text-text-muted">{counts[id]}</span>
                  {on && <motion.span layoutId="pm-tab" className="absolute inset-x-0 bottom-0 h-[2px] bg-brand" transition={{ type: "spring", stiffness: 380, damping: 34 }} />}
                </button>
              );
            })}
          </div>

          <label className={`${box} flex h-11 min-w-0 items-center gap-2.5 rounded-[2px] px-4 focus-within:border-brand lg:min-w-[420px]`}>
            <Icon name="search" size={14} className="shrink-0 text-text-muted" />
            <span className="sr-only">Cari pesanan</span>
            <input
              type="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nomor pesanan, pembeli, atau lot"
              className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-text-placeholder"
            />
          </label>
        </div>

        {/* Chip grade menurut tab: berbayar A dan B, free C sampai E */}
        <div role="group" aria-label="Grade" className="-mx-5 flex items-center gap-2 overflow-x-auto px-5 pt-5 sm:mx-0 sm:px-0">
          {(["semua", ...GRADES_OF[tab]] as const).map((g) => {
            const on = grade === g;
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                title={g === "semua" ? undefined : GRADE_HELP[g]}
                onClick={() => setGrade(g)}
                className={chipClass(on)}
              >
                {g === "semua" ? "Semua grade" : `Grade ${g}`}
              </button>
            );
          })}
          <p role="status" className="ml-auto hidden shrink-0 pl-4 text-[12px] tabular-nums text-text-muted sm:block">
            {rows.length} pesanan
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-6">
          {rows.length === 0 ? (
            <p className="rounded-[2px] border border-line bg-panel p-6 text-[15px] text-text-muted">Belum ada pesanan yang cocok. Ubah tab, grade, atau kata cari.</p>
          ) : (
            <Table label="Tabel pesanan masuk" head={["Pesanan", "Waktu pesan", "Pembeli", "Lot", "Grade", "Jumlah", "Total", "Status", "Tindakan"]} widths={W}>
              {rows.map((o) => (
                <Row key={o.id} widths={W}>
                  {o.live ? (
                    <Link
                      href={`/pesanan-masuk/detail?id=${encodeURIComponent(o.id)}`}
                      aria-label={`Buka detail pesanan ${o.id}`}
                      className="w-fit font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
                    >
                      {o.id}
                    </Link>
                  ) : (
                    <span className="font-medium">{o.id}</span>
                  )}
                  <span className="tabular-nums">{waktu(o.createdAt)}</span>
                  <span>{o.buyer}</span>
                  <span>{o.lot}</span>
                  <span>
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[12px] font-medium ${o.gratis ? "bg-accent text-text" : "bg-brand-soft text-brand"}`}>{o.grade}</span>
                  </span>
                  <span className="tabular-nums">
                    {num(o.qty)} {o.unit}
                  </span>
                  <span className="tabular-nums">{o.gratis ? "Free" : rupiah(o.total)}</span>
                  <span className="flex flex-col items-start gap-1.5">
                    <StatusPill tone={tone(o.status, o.batal)}>{STATUS_LABEL(o.status, o.pickup, o.gratis, o.batal)}</StatusPill>
                    {!o.batal && o.status < 3 && o.lock && o.lock !== "terpenuhi" && o.lock !== "draf" && (
                      <StatusPill tone={lockTone(o.lock)}>{PENGELUARAN_LABEL[o.lock]}</StatusPill>
                    )}
                  </span>
                  <span>
                    <Action o={o} />
                  </span>
                </Row>
              ))}
            </Table>
          )}
        </div>
        <p className="pt-8 text-[12px] text-text-muted">
          Pesanan dari UMKM yang memesan lotmu muncul di sini.
        </p>
      </div>
    </section>
  );
}
