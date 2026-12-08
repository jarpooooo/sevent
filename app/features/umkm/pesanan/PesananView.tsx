"use client";

import { m as motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Pager, usePaged } from "../../../components/ui/paging";
import { panel } from "../../../components/ui/styles";
import { StatusPill } from "../../../components/ui/table";
import MosaicCover from "../../../components/mosaic/MosaicCover";
import { lotHref, useLotBySlug } from "../katalog/lots-cloud";
import { BUY_MODEL_LABEL } from "../../../lib/domain/types";
import { num, rupiah } from "../../../lib/format";
import { tone, when, type Row } from "./samples";
import { advanceOrder, cancelLotOrder, COMPLAINT_HOURS, expireLotOrders, isCancelled, isOpenOrder, MAX_STATUS, ORDER_STEPS, useOrders } from "./orders";
import { ChipBar, TabBar } from "../../../components/ui/tabs";
import { PAY_NOTE } from "../../../lib/pay-note";

function Dl({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <h3 className="text-[13px] font-medium">{title}</h3>
      <dl className="flex flex-col gap-2 text-[13px] leading-[18px]">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[96px_minmax(0,1fr)] gap-3">
            <dt className="text-text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function OrderCard({ r, open, onToggle }: { r: Row; open: boolean; onToggle: () => void }) {
  const { o } = r;
  const lot = useLotBySlug(o.slug);
  const steps = ORDER_STEPS(o.pickup, o.price === 0);
  const total = o.qty * o.price;
  const place = [o.origin, o.province].filter(Boolean).join(", ");
  const panelId = `rincian-${o.id}`;
  const next = steps[o.status + 1];
  const photo = o.photo ?? lot?.photo;
  const grade = o.grade ?? lot?.grade;
  const gratis = o.price === 0;
  const batal = isCancelled(o);
  const menunggu = isOpenOrder(o);
  const [err, setErr] = useState("");
  const batalkan = async () => {
    if (!window.confirm(`Batalkan pesanan ${o.title}? Stok dikembalikan dan pesanan tidak bisa dibayar lagi.`)) return;
    const r = await cancelLotOrder(o.id, "umkm");
    setErr(r.ok ? "" : (r.error ?? "Gagal membatalkan."));
  };

  return (
    <article className={`${panel} overflow-hidden ${open ? "!border-brand" : ""}`}>
      <div className="flex gap-4 p-4 sm:gap-5 sm:p-5">
        <div className="relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-[2px] bg-thumb-empty sm:h-[112px] sm:w-[112px]">
          {photo && (
            <Image
              src={photo}
              alt={o.alt ?? lot?.alt ?? o.title}
              fill
              sizes="112px"
              className="object-cover"
              style={{ objectPosition: o.focus ?? lot?.focus }}
            />
          )}
          <MosaicCover cols={3} rows={3} hidden seed={o.id.length + o.qty} trigger="inView" startDelay={0.1} origin={{ x: 0.5, y: 0.5 }} className="absolute inset-0" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row md:justify-between md:gap-6">
          <div className="flex min-w-0 flex-col gap-2">
            <h2 className="text-[18px] font-medium leading-[22px]">
              <Link href={lotHref(o.slug)} className="underline-offset-4 hover:underline">
                {o.title}
              </Link>
            </h2>
            <ul className="flex flex-wrap gap-1.5 text-[12px] leading-[15px]">
              {grade && (
                <li className={`rounded-full px-2.5 py-1 font-medium text-text ${gratis ? "bg-accent" : "bg-brand-soft"}`}>Grade {grade}</li>
              )}
              {[o.category, gratis ? "Perca gratis" : (BUY_MODEL_LABEL[o.model] ?? "Harga")].filter(Boolean).map((c) => (
                <li key={c} className="rounded-full bg-brand-soft/70 px-2.5 py-1 text-text">
                  {c}
                </li>
              ))}
            </ul>
            <p className="text-[13px] leading-[18px] text-text-muted">
              {num(o.qty)} {o.unit} × {gratis ? "Gratis" : rupiah(o.price)} per {o.unit}. {o.pickup === "ambil" ? "Ambil sendiri" : "Diantar"}
              {place && `, ${place}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 md:shrink-0 md:flex-col md:items-end md:gap-1.5">
            <StatusPill tone={tone(o.status, batal)}>{batal ? "Dibatalkan" : steps[o.status].t}</StatusPill>
            <p className="font-display text-[22px] leading-6 tabular-nums tracking-[-0.02em] text-brand">{gratis ? "Gratis" : rupiah(total)}</p>
            <p className="text-[12px] leading-[15px] text-text-muted">
              #{o.id}, {when(o.createdAt)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`${open ? "Tutup" : "Buka"} rincian pesanan ${o.title}`}
          className="grid size-8 shrink-0 place-items-center self-start rounded-[2px] bg-brand-soft transition-colors hover:bg-[#cfe6e2]"
        >
          <svg
            width="8"
            height="4"
            viewBox="0 0 8 4"
            fill="none"
            aria-hidden="true"
            className={`transition-transform duration-300 ease-out ${open ? "rotate-180" : ""}`}
          >
            <path d="M.5.5 4 3.5 7.5.5" stroke="#16746a" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div
        id={panelId}
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden" inert={!open}>
          <div className="flex flex-col gap-6 border-t border-border px-4 pb-5 pt-5 sm:px-5">
            {batal && (
              <p className="text-[14px] leading-[20px] text-text-muted">
                Pesanan dibatalkan {o.cancelledBy === "pabrik" ? "oleh pabrik" : o.cancelledBy === "otomatis" ? "otomatis karena batas bayar terlewat" : "olehmu"}. Stok sudah dikembalikan dan tidak ada yang perlu dibayar.
              </p>
            )}
            {menunggu && o.expiresMs && (
              <p className="text-[14px] leading-[20px] text-text-muted">
                Bayar sebelum {new Date(o.expiresMs).toLocaleString("id-ID", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}. Lewat batas itu pesanan dibatalkan dan stok dikembalikan.
              </p>
            )}
            <ol hidden={batal} className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
              {steps.map((s, i) => {
                const state = i < o.status ? "done" : i === o.status ? "now" : "next";
                return (
                  <li key={s.t} aria-current={state === "now" ? "step" : undefined} className="flex flex-col gap-1.5">
                    <span
                      aria-hidden="true"
                      className={`block h-2.5 rounded-[2px] ${
                        state === "done" ? "bg-brand" : state === "now" ? "bg-accent" : "bg-brand-soft"
                      }`}
                    />
                    <p className={`text-[13px] leading-4 ${state === "next" ? "text-text-muted" : "font-medium"}`}>{s.t}</p>
                    <p className="text-[12px] leading-[15px] text-text-muted">{s.d}</p>
                  </li>
                );
              })}
            </ol>

            <div className="grid gap-6 md:grid-cols-3 md:gap-8">
              <Dl
                title="Tentang lot"
                rows={[
                  ["Kode lot", o.code],
                  ["Grade", grade ? `Grade ${grade}` : "-"],
                  ["Bahan", lot?.spec.jenis ?? "-"],
                  ["Warna", lot?.spec.warna ?? "-"],
                  ["Ukuran", lot?.spec.ukuran ?? "-"],
                  ["Kondisi", lot?.spec.kondisi ?? "-"],
                ]}
              />
              <Dl
                title="Rincian pembayaran"
                rows={[
                  ["Barang", `${num(o.qty)} ${o.unit} × ${rupiah(o.price)} = ${rupiah(total)}`],
                  ["Biaya platform", "Rp0, UMKM tidak membayar"],
                  ["Pengiriman", o.pickup === "ambil" ? "Ambil sendiri, gratis" : "Diantar pabrik, gratis"],
                  ["Transfer", `${rupiah(total)} langsung ke pabrik`],
                ]}
              />
              <Dl
                title="Penerimaan"
                rows={[
                  ["Cara terima", o.pickup === "ambil" ? "Ambil sendiri" : "Diantar pabrik"],
                  [o.pickup === "ambil" ? "Lokasi" : "Alamat", o.pickup === "ambil" ? `Pabrik Contoh, ${place}` : (o.address ?? "-")],
                  ["Dipesan", when(o.createdAt)],
                  ["Komplain", `${COMPLAINT_HOURS} jam setelah barang diterima`],
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              {o.status === 3 && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => advanceOrder(o.id)}
                  className="h-11 rounded-[2px] bg-brand px-5 text-[14px] font-medium text-surface transition-colors hover:bg-brand-hover"
                >
                  Konfirmasi barang diterima
                </motion.button>
              )}
              {menunggu && (
                <>
                  <Link
                    href={`/pesanan-saya/bayar?id=${encodeURIComponent(o.id)}`}
                    className="flex h-11 items-center rounded-[2px] bg-brand px-5 text-[14px] font-medium text-surface transition-colors hover:bg-brand-hover"
                  >
                    Bayar sekarang
                  </Link>
                  <button
                    type="button"
                    onClick={batalkan}
                    className="h-11 rounded-[2px] border border-border-strong px-5 text-[14px] font-medium transition-colors hover:bg-card"
                  >
                    Batalkan pesanan
                  </button>
                </>
              )}
              {err && <p role="alert" className="text-[13px] text-text">{err}</p>}
              {o.status >= 1 && o.status < 3 && (
                <button
                  type="button"
                  onClick={() => advanceOrder(o.id)}
                  className="h-11 rounded-[2px] border border-brand px-5 text-[14px] font-medium text-brand transition-colors hover:bg-brand-soft"
                >
                  Simulasikan tahap berikutnya
                </button>
              )}
              {o.status === 4 && (
                <button
                  type="button"
                  onClick={() => advanceOrder(o.id)}
                  className="h-11 rounded-[2px] border border-brand px-5 text-[14px] font-medium text-brand transition-colors hover:bg-brand-soft"
                >
                  Simulasikan masa komplain selesai
                </button>
              )}
              {o.status >= 3 && o.status < MAX_STATUS && (
                <Link
                  href="/kontak"
                  className="flex h-11 items-center rounded-[2px] border border-border-strong px-5 text-[14px] font-medium transition-colors hover:bg-card"
                >
                  Laporkan masalah
                </Link>
              )}
              <Link
                href={`/pesanan-saya/detail?id=${encodeURIComponent(o.id)}`}
                className="flex h-11 items-center rounded-[2px] border border-brand px-5 text-[14px] font-medium text-brand transition-colors hover:bg-brand-soft"
              >
                Lihat detail pesanan
              </Link>
              <Link
                href={lotHref(o.slug)}
                className="text-[14px] font-medium text-brand underline underline-offset-4"
              >
                {o.status === 5 ? "Lihat lot dan tulis ulasan" : "Lihat lot"}
              </Link>
              <p hidden={batal} className="text-[12px] leading-[15px] text-text-muted">
                {next
                  ? o.status >= 3
                    ? `Selanjutnya: ${next.t}. Kamu yang mengonfirmasi setelah barang ${o.pickup === "kirim" ? "diantar pabrik" : "kamu ambil"}.`
                    : `Selanjutnya: ${next.t}. Tombol simulasi mewakili pabrik.`
                  : "Transaksi selesai. Potongan marketplace 2% dicatat dari penjualan pabrik."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

type Filter = "semua" | "jalan" | "selesai" | "batal";
const FILTERS: { k: Filter; t: string }[] = [
  { k: "semua", t: "Semua" },
  { k: "jalan", t: "Berjalan" },
  { k: "selesai", t: "Selesai" },
  { k: "batal", t: "Dibatalkan" },
];
/** Tab utama: jenis pesanan menurut pembayarannya. Gratis = Perca gratis (Grade C sampai E, Rp0). */
type Jenis = "semua" | "berbayar" | "gratis";
const JENIS: { k: Jenis; t: string }[] = [
  { k: "semua", t: "Semua" },
  { k: "berbayar", t: "Berbayar" },
  { k: "gratis", t: "Gratis" },
];

export default function PesananView() {
  const orders = useOrders();
  const [jenis, setJenis] = useState<Jenis>("semua");
  const [filter, setFilter] = useState<Filter>("semua");
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);
  // pesanan yang lewat batas bayar dibatalkan otomatis saat daftar ini terbuka
  useEffect(() => {
    void expireLotOrders();
  }, [orders]);

  const rows: Row[] = orders.map((o) => ({ o }));
  const inJenis = (r: Row, j: Jenis) => (j === "semua" ? true : j === "gratis" ? r.o.price === 0 : r.o.price > 0);
  const dalamJenis = rows.filter((r) => inJenis(r, jenis));
  const cocok = (r: Row, f: Filter) => (f === "semua" ? true : f === "batal" ? isCancelled(r.o) : isCancelled(r.o) ? false : f === "jalan" ? r.o.status < 5 : r.o.status === 5);
  const count = (f: Filter) => dalamJenis.filter((r) => cocok(r, f)).length;
  const shown = dalamJenis.filter((r) => cocok(r, filter));
  const [anchor, paged] = usePaged(shown, 8, `${jenis}|${filter}`);
  const firstActive = rows.find((r) => r.o.status < 5 && !isCancelled(r.o))?.o.id ?? null;
  const open = openId === undefined ? firstActive : openId;

  return (
    <section aria-label="Pesanan saya" className="pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-9 sm:px-10 lg:px-16">
        <h1 className="font-display text-[clamp(36px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Pesanan saya</h1>
        <p className="mt-2.5 max-w-[640px] text-[15px] leading-[22px] text-text-muted">
          Pantau lot yang sudah kamu pesan, dari dibuat sampai diterima. Kamu membayar lewat Midtrans, tanpa biaya platform.
        </p>

        <TabBar
          className="mt-7"
          label="Jenis pesanan"
          value={jenis}
          onChange={(k) => {
            setJenis(k);
            setFilter("semua");
          }}
          tabs={JENIS.map((j) => ({ k: j.k, t: j.t, n: rows.filter((r) => inJenis(r, j.k)).length }))}
        />

        <ChipBar className="mt-4" label="Saring status pesanan" value={filter} onChange={setFilter} chips={FILTERS.map((f) => ({ k: f.k, t: f.t, n: count(f.k) }))} />

        <div ref={anchor} className="mt-6 flex scroll-mt-24 flex-col gap-4">
          {shown.length === 0 ? (
            <p className="py-8 text-[15px] text-text-muted">Belum ada pesanan di daftar ini.</p>
          ) : (
            paged.slice.map((r) => (
              <OrderCard key={r.o.id} r={r} open={open === r.o.id} onToggle={() => setOpenId(open === r.o.id ? null : r.o.id)} />
            ))
          )}
          <Pager {...paged} noun="pesanan" />
        </div>

        {orders.length === 0 ? (
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <p className="text-[15px] text-text-muted">Belum ada pesananmu.</p>
            <Link
              href="/katalog"
              className="rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-surface transition-colors hover:bg-brand-hover"
            >
              Buka katalog
            </Link>
          </div>
        ) : null}

        <p className="mt-10 text-[12px] text-text-muted">
          {PAY_NOTE}
        </p>
      </div>
    </section>
  );
}
