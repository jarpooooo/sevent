"use client";

import { ArrowUpRight, CalendarDays, PackageCheck, ShieldAlert, Ticket, Truck, Users, type LucideIcon } from "lucide-react";
import { m as motion } from "motion/react";
import Link from "next/link";
import Counter from "../../components/ui/Counter";
import { useSafeReducedMotion } from "../../components/motion/useSafeReducedMotion";
import { num, rupiah } from "../../lib/format";
import { activeTickets } from "../../lib/domain/workshop";
import { useTickets, useToday, useWorkshops } from "../workshop/store";
import { PG_LABEL, type PenggunaStatus, V_LABEL, type VStatus, WS_TAHAP, useAkun, usePenggunaAdmin, usePesanan, vstatus, workshopTahap } from "./data";
import { Card, PageHead } from "./ui";

const EASE = [0.16, 1, 0.3, 1] as const;
const SHORT = ["Dibuat", "Dibayar", "Disiapkan", "Dikirim", "Diterima", "Selesai"];

/** Satu angka besar dengan meteran 10 ubin (porsi dari total). */
function Kpi({ label, value, of, hint, i, Icon }: { label: string; value: number; of: number; hint: string; i: number; Icon: LucideIcon }) {
  const reduce = useSafeReducedMotion();
  return (
    <motion.div
      className="flex flex-col gap-4 rounded-[2px] border border-line bg-panel p-5"
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE, delay: 0.08 * i }}
    >
      <p className="flex items-center justify-between gap-2 text-[13px] text-text-muted">
        {label}
        <Icon aria-hidden="true" className="size-[18px] text-brand" strokeWidth={1.8} />
      </p>
      <p className="font-display text-[44px] leading-none tabular-nums tracking-[-0.03em]">
        <Counter value={value} format={num} />
      </p>
      <div aria-hidden="true" className="h-1.5 overflow-hidden bg-brand-soft">
        <motion.div
          className="h-full bg-brand"
          initial={reduce ? false : { scaleX: 0 }}
          animate={{ scaleX: of ? value / of : 0 }}
          transition={{ duration: 0.7, ease: EASE, delay: reduce ? 0 : 0.25 + 0.08 * i }}
          style={{ originX: 0 }}
        />
      </div>
      <p className="text-[12px] text-text-muted">{hint}</p>
    </motion.div>
  );
}

const SEG: { v: VStatus; bg: string }[] = [
  { v: "ok", bg: "bg-brand" },
  { v: "menunggu", bg: "bg-accent" },
  { v: "revisi", bg: "bg-warn-soft" },
  { v: "belum", bg: "bg-brand-soft" },
];

/** Satu bar bertumpuk: lebar tiap segmen sebanding dengan jumlahnya, dengan hitungan di legenda. */
function StackBar({ label, href, items }: { label: string; href: string; items: VStatus[] }) {
  const reduce = useSafeReducedMotion();
  const total = items.length || 1;
  return (
    <div className="flex flex-col gap-2.5">
      <p className="flex items-baseline justify-between text-[13px]">
        <Link href={href} className="font-medium hover:text-brand">
          {label}
        </Link>
        <span className="tabular-nums text-text-muted">{items.length} akun</span>
      </p>
      <div role="img" aria-label={`${label}: ${SEG.map((s) => `${items.filter((x) => x === s.v).length} ${V_LABEL[s.v]}`).join(", ")}`} className="flex h-3 w-full overflow-hidden bg-brand-soft">
        {SEG.map((s, i) => {
          const n = items.filter((x) => x === s.v).length;
          return n ? (
            <motion.div
              key={s.v}
              className={s.bg}
              style={{ width: `${(n / total) * 100}%`, originX: 0 }}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, ease: EASE, delay: reduce ? 0 : 0.15 + i * 0.06 }}
            />
          ) : null;
        })}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-text-muted">
        {SEG.map((s) => (
          <li key={s.v} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`block size-2.5 ${s.bg} ${s.v === "revisi" ? "border border-accent" : ""}`} />
            {V_LABEL[s.v]} <span className="tabular-nums text-text">{items.filter((x) => x === s.v).length}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PG_SEG: { v: PenggunaStatus; bg: string }[] = [
  { v: "aktif", bg: "bg-brand" },
  { v: "belum", bg: "bg-brand-soft" },
  { v: "ditangguhkan", bg: "bg-warn-soft" },
];

function PenggunaStackBar({ items }: { items: PenggunaStatus[] }) {
  const reduce = useSafeReducedMotion();
  const total = items.length || 1;
  return (
    <div className="flex flex-col gap-2.5">
      <p className="flex items-baseline justify-between text-[13px]">
        <Link href="/admin/pengguna" className="font-medium hover:text-brand">
          Pengguna (Masyarakat Umum)
        </Link>
        <span className="tabular-nums text-text-muted">{items.length} akun</span>
      </p>
      <div
        role="img"
        aria-label={`Pengguna: ${PG_SEG.map((s) => `${items.filter((x) => x === s.v).length} ${PG_LABEL[s.v]}`).join(", ")}`}
        className="flex h-3 w-full overflow-hidden bg-brand-soft"
      >
        {PG_SEG.map((s, i) => {
          const n = items.filter((x) => x === s.v).length;
          return n ? (
            <motion.div
              key={s.v}
              className={s.bg}
              style={{ width: `${(n / total) * 100}%`, originX: 0 }}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, ease: EASE, delay: reduce ? 0 : 0.15 + i * 0.06 }}
            />
          ) : null;
        })}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-text-muted">
        {PG_SEG.map((s) => (
          <li key={s.v} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`block size-2.5 ${s.bg} ${s.v === "ditangguhkan" ? "border border-accent" : ""}`} />
            {PG_LABEL[s.v]} <span className="tabular-nums text-text">{items.filter((x) => x === s.v).length}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Tahap = { key: string; label: string; n: number; href: string; tone: string };

/** Batang per tahap: tinggi sebanding dengan jumlah, klik batang membuka daftar yang sudah disaring ke tahap itu. */
function TahapBars({ items, noun, label }: { items: Tahap[]; noun: string; label: string }) {
  const reduce = useSafeReducedMotion();
  const maxN = Math.max(0, ...items.map((t) => t.n));
  return (
    <div
      className="grid grid-cols-[repeat(var(--m),minmax(0,1fr))] items-end gap-x-3 gap-y-8 sm:grid-cols-[repeat(var(--n),minmax(0,1fr))] sm:gap-5"
      // layar sempit: paling banyak 3 batang per baris supaya label tahap tidak bertabrakan
      style={{ "--n": items.length, "--m": Math.min(items.length, items.length > 4 ? 3 : items.length) } as React.CSSProperties}
      role="list"
      aria-label={label}
    >
      {items.map((t, s) => (
        <div key={t.key} role="listitem">
          <Link
            href={t.href}
            aria-label={`${t.label}, ${t.n} ${noun}. Buka daftar ${noun} di tahap ini.`}
            className="group flex flex-col gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
          >
            <div className="flex h-[160px] flex-col justify-end">
              <p className="mb-1.5 text-center font-display text-[20px] leading-none tabular-nums">{t.n}</p>
              <motion.div
                className={`transition-opacity group-hover:opacity-80 ${t.tone}`}
                initial={reduce ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.7, ease: EASE, delay: 0.2 + s * 0.07 }}
                style={{ height: `${maxN ? Math.max(t.n ? 4 : 1, (t.n / maxN) * 120) : 1}px`, originY: 1 }}
              />
            </div>
            <p className="border-t border-line pt-2 text-center text-[12px] leading-4 text-text-muted group-hover:text-text">{t.label}</p>
          </Link>
        </div>
      ))}
    </div>
  );
}

export default function Ringkasan() {
  const umkm = useAkun("umkm");
  const pabrik = useAkun("pabrik");
  const pengguna = usePenggunaAdmin();
  const pesanan = usePesanan();
  const workshops = useWorkshops();
  const tickets = useTickets();
  const today = useToday();
  const reduce = useSafeReducedMotion();

  const akun = [...umkm, ...pabrik];
  const menunggu = akun.filter((a) => vstatus(a.p) === "menunggu");
  const revisi = akun.filter((a) => vstatus(a.p) === "revisi").length;
  const berjalan = pesanan.filter(({ o }) => o.status >= 1 && o.status <= 3).length;
  // pesanan yang sedang diantar pabrik, menunggu UMKM mengonfirmasi barang tiba
  const diantar = pesanan.filter(({ o }) => o.pickup === "kirim" && o.status === 3);
  const pgPending = pengguna.filter((u) => u.status === "belum");
  const pgAktif = pengguna.filter((u) => u.status === "aktif").length;
  const totalTiket = pengguna.reduce((n, u) => n + u.ticketCount, 0);
  const totalProduk = pengguna.reduce((n, u) => n + u.orderCount, 0);
  const totalHilir = pengguna.reduce((n, u) => n + u.paidTotal, 0);

  const wsTahap = workshops.map((w) => workshopTahap(w, tickets, today));
  const wsBuka = wsTahap.filter((t) => t === "buka").length;
  const kursi = workshops.reduce((n, w) => n + w.quota, 0);
  const terisi = workshops.reduce((n, w) => n + activeTickets(tickets, w.id).length, 0);
  const queue = [
    ...menunggu.map((a) => ({ id: a.id, href: `/admin/${a.kind}/detail?id=${a.id}`, t: `Periksa ${a.p.business}`, d: a.kind === "umkm" ? "Verifikasi UMKM" : "Verifikasi pabrik" })),
    ...pgPending.map((u) => ({ id: u.id, href: `/admin/pengguna/detail?id=${encodeURIComponent(u.id)}`, t: `Tinjau akun ${u.akun.name}`, d: "Pengguna belum verifikasi" })),
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHead title="Ringkasan" desc="Yang perlu diputuskan hari ini: verifikasi akun UMKM, pabrik, dan pengguna, pengantaran pesanan, serta aktivitas pesanan dan workshop." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi i={0} Icon={ShieldAlert} label="Menunggu verifikasi" value={menunggu.length} of={akun.length} hint={`dari ${akun.length} akun UMKM dan pabrik`} />
        <Kpi i={1} Icon={Users} label="Pengguna aktif" value={pgAktif} of={pengguna.length} hint={`dari ${pengguna.length} akun masyarakat umum`} />
        <Kpi i={2} Icon={Truck} label="Pesanan berjalan" value={berjalan} of={pesanan.length} hint={`dari ${pesanan.length} pesanan lot pabrik`} />
        <Kpi i={3} Icon={PackageCheck} label="Sedang diantar pabrik" value={diantar.length} of={pesanan.length} hint={`${revisi} akun usaha perlu revisi`} />
        <Kpi i={4} Icon={CalendarDays} label="Workshop dibuka" value={wsBuka} of={workshops.length} hint={`dari ${workshops.length} workshop UMKM`} />
        <Kpi i={5} Icon={Ticket} label="Kursi workshop terisi" value={terisi} of={kursi} hint={`dari ${num(kursi)} kursi di semua workshop`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card title="Status verifikasi" desc="Sebaran akun UMKM, pabrik, dan masyarakat umum menurut status verifikasi.">
          <div className="flex flex-col gap-6">
            <StackBar label="UMKM" href="/admin/umkm" items={umkm.map((a) => vstatus(a.p))} />
            <StackBar label="Pabrik" href="/admin/pabrik" items={pabrik.map((a) => vstatus(a.p))} />
            <PenggunaStackBar items={pengguna.map((u) => u.status)} />
          </div>
        </Card>

        <Card title="Antrean tindakan" desc={queue.length ? `${queue.length} hal menunggu keputusanmu.` : "Tidak ada yang menunggu."}>
          {queue.length === 0 ? (
            <p className="text-[14px] text-text-muted">Antrean kosong. Akun baru atau paket terkirim akan muncul di sini.</p>
          ) : (
            <ul className="flex flex-col">
              {queue.slice(0, 6).map((q, i) => (
                <motion.li
                  key={q.id}
                  className="border-t border-line first:border-t-0"
                  initial={reduce ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4, ease: EASE, delay: 0.3 + i * 0.06 }}
                >
                  <Link href={q.href} className="flex items-center justify-between gap-3 py-3 transition-colors hover:text-brand">
                    <span className="flex flex-col">
                      <span className="text-[14px] font-medium">{q.t}</span>
                      <span className="text-[12px] text-text-muted">{q.d}</span>
                    </span>
                    <span className="flex items-center gap-1 text-[13px] text-brand">
                      Buka
                      <ArrowUpRight aria-hidden="true" className="size-3.5" strokeWidth={2} />
                    </span>
                  </Link>
                </motion.li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="Aktivitas masyarakat di hilir"
        desc="Pendaftaran workshop dan pembelian produk UMKM oleh akun Pengguna."
        aside={
          <Link href="/admin/pengguna" className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-brand hover:text-brand-hover">
            Kelola Pengguna
            <ArrowUpRight aria-hidden="true" className="size-3.5" strokeWidth={2} />
          </Link>
        }
      >
        <dl className="grid gap-4 sm:grid-cols-4">
          <div className="flex flex-col gap-1 border-t border-line pt-3 sm:border-t-0 sm:pt-0">
            <dt className="text-[12px] text-text-muted">Total Pengguna</dt>
            <dd className="font-display text-[28px] leading-none tabular-nums text-text">{num(pengguna.length)}</dd>
            <dd className="text-[12px] text-text-muted">{pgAktif} terverifikasi</dd>
          </div>
          <div className="flex flex-col gap-1 border-t border-line pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <dt className="text-[12px] text-text-muted">Tiket workshop</dt>
            <dd className="font-display text-[28px] leading-none tabular-nums text-brand">{num(totalTiket)}</dd>
            <dd className="text-[12px] text-text-muted">pendaftaran aktif</dd>
          </div>
          <div className="flex flex-col gap-1 border-t border-line pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <dt className="text-[12px] text-text-muted">Pesanan produk</dt>
            <dd className="font-display text-[28px] leading-none tabular-nums text-brand">{num(totalProduk)}</dd>
            <dd className="text-[12px] text-text-muted">produk olahan UMKM</dd>
          </div>
          <div className="flex flex-col gap-1 border-t border-line pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <dt className="text-[12px] text-text-muted">Perputaran hilir</dt>
            <dd className="font-display text-[28px] leading-none tabular-nums text-text">{rupiah(totalHilir)}</dd>
            <dd className="text-[12px] text-text-muted">transaksi terbayar</dd>
          </div>
        </dl>
      </Card>

      <Card title="Pesanan per tahap" desc="Tinggi batang mengikuti jumlah pesanan di tiap tahap. Klik batang untuk membuka daftar pesanan yang sudah disaring ke tahap itu.">
        <TahapBars
          label="Pesanan per tahap"
          noun="pesanan"
          items={SHORT.map((label, st) => ({
            key: label,
            label,
            n: pesanan.filter(({ o }) => o.status === st).length,
            href: `/admin/pesanan?tahap=${st}`,
            tone: st >= 4 ? "bg-brand" : st === 0 ? "bg-brand-soft" : "bg-accent",
          }))}
        />
      </Card>

      <Card
        title="Workshop per tahap"
        desc="Tinggi batang mengikuti jumlah workshop di tiap tahap. Klik batang untuk membuka daftar workshop yang sudah disaring ke tahap itu."
        aside={
          <Link href="/admin/workshop" className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-brand hover:text-brand-hover">
            Kelola Workshop
            <ArrowUpRight aria-hidden="true" className="size-3.5" strokeWidth={2} />
          </Link>
        }
      >
        <TahapBars
          label="Workshop per tahap"
          noun="workshop"
          items={WS_TAHAP.map((t) => ({
            key: t.v,
            label: t.t,
            n: wsTahap.filter((x) => x === t.v).length,
            href: `/admin/workshop?tahap=${t.v}`,
            tone: t.v === "lewat" ? "bg-brand" : t.v === "buka" ? "bg-accent" : t.v === "penuh" ? "bg-brand-soft border border-brand" : "bg-brand-soft",
          }))}
        />
      </Card>
    </div>
  );
}
