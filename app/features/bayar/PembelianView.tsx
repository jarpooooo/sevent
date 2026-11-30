"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { panel } from "../../components/ui/styles";
import { StatusPill } from "../../components/ui/table";
import { ORDER_STATUS_LABEL } from "../../lib/domain/commerce";
import { TICKET_STATUS_LABEL } from "../../lib/domain/workshop";
import { num } from "../../lib/format";
import { usePengguna } from "../auth/pengguna";
import PabrikPage from "../pabrik/PabrikPage";
import { cancelOrder, useProductOrders, useProducts } from "../produk/store";
import { cancelTicket, useHydrated, useTickets, useWorkshops } from "../workshop/store";
import { DateTile, fmtDate, fmtStamp, fmtTime, priceLabel, VerifyBanner } from "../workshop/ui";
import { PageSkeleton } from "../../components/ui/Skeleton";
import { dokUrl } from "../dokumen/links";
import { CLOUD } from "../../lib/cloud/config";

type Tab = "workshop" | "produk";

const act = "rounded-[2px] px-4 py-2.5 text-[13px] font-medium transition-colors";

/** Riwayat pembelian Pengguna: tiket workshop dan pesanan produk, dengan akses ke tiket, nota, dan pembayaran. */
export default function PembelianView({ initial = "workshop" }: { initial?: Tab }) {
  const me = usePengguna();
  const hydrated = useHydrated();
  const workshops = useWorkshops();
  const tickets = useTickets().filter((t) => me && t.userId === me.id);
  const orders = useProductOrders().filter((o) => me && o.buyerId === me.id);
  const [tab, setTab] = useState<Tab>(initial);
  const [asking, setAsking] = useState<string | null>(null);
  const [err, setErr] = useState("");

  if (!hydrated || me === undefined) return <PageSkeleton />;

  const confirmCancel = (id: string, run: () => { ok: boolean; error?: string }) =>
    asking === id ? (
      <span className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            const r = run();
            setErr(r.ok ? "" : (r.error ?? ""));
            setAsking(null);
          }}
          className={`${act} bg-inverse text-on-dark`}
        >
          Ya, batalkan
        </button>
        <button type="button" onClick={() => setAsking(null)} className="px-2 py-2.5 text-[13px] font-medium text-text-muted hover:text-text">
          Tidak
        </button>
      </span>
    ) : (
      <button type="button" onClick={() => setAsking(id)} className={`${act} border border-border-strong hover:bg-brand-soft`}>
        Batalkan
      </button>
    );

  const empty = (t: string, href: string, cta: string) => (
    <div className={`${panel} flex flex-col items-start gap-3 p-7`}>
      <h2 className="font-display text-[26px] tracking-[-0.02em]">{t}</h2>
      <Link href={href} className="mt-2 rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-on-dark hover:bg-brand-hover">
        {cta}
      </Link>
    </div>
  );

  return (
    <PabrikPage
      label="Pembelian saya"
      title="Pembelian saya"
      desc="Tiket workshop dan pesanan produk yang kamu beli. Buka tiket untuk ditunjukkan di lokasi, atau nota sebagai bukti pembayaran."
      note={CLOUD ? "Pembelian tersimpan di akunmu. Pembayaran adalah simulasi." : "Pembelian tersimpan di browser ini (demo). Pembayaran adalah simulasi."}
    >
      {me && !me.verifiedAt && <VerifyBanner />}

      <div role="tablist" aria-label="Jenis pembelian" className="flex w-fit gap-1 rounded-full bg-brand-soft p-1">
        {(
          [
            ["workshop", `Tiket workshop (${tickets.length})`],
            ["produk", `Produk (${orders.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-full px-5 py-2 text-[14px] font-medium transition-colors ${tab === id ? "bg-brand text-on-dark" : "text-text hover:bg-card/60"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "workshop" ? (
        tickets.length === 0 ? (
          empty("Belum ada tiket.", "/workshop", "Lihat workshop")
        ) : (
          <ul className="flex flex-col gap-3">
            {tickets.map((t) => {
              const w = workshops.find((x) => x.id === t.workshopId);
              const off = t.status === "dibatalkan";
              const wait = t.status === "menunggu";
              return (
                <li key={t.code} className={`${panel} flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5`}>
                  {w ? <DateTile date={w.date} muted={off} /> : <span className="size-14 shrink-0 border border-line" aria-hidden="true" />}
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="text-[15px] font-semibold leading-snug">{w?.title ?? "Workshop sudah dihapus"}</p>
                    {w && (
                      <p className="text-[13px] text-text-muted">
                        {fmtDate(w.date)}, {fmtTime(w)}. {w.venue}
                      </p>
                    )}
                    <p className="text-[12px] text-text-muted">
                      <span className="font-medium tabular-nums text-text">{t.code}</span>, {priceLabel(t.amount)}, dipesan {fmtStamp(t.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusPill tone={off ? "idle" : wait ? "wait" : "ok"}>{TICKET_STATUS_LABEL[t.status]}</StatusPill>
                    {wait && (
                      <Link href={`/pembayaran?jenis=tiket&id=${t.code}`} className={`${act} bg-brand text-on-dark hover:bg-brand-hover`}>
                        Bayar
                      </Link>
                    )}
                    {!off && !wait && (
                      <Link href={dokUrl("tiket-workshop", t.code)} className={`${act} bg-brand text-on-dark hover:bg-brand-hover`}>
                        Tiket
                      </Link>
                    )}
                    {!off && !wait && t.amount > 0 && (
                      <Link href={dokUrl("nota-workshop", t.code)} className={`${act} bg-brand-soft text-brand hover:bg-[#cfe6e2]`}>
                        Nota
                      </Link>
                    )}
                    {(wait || t.status === "terdaftar" || t.status === "lunas") && confirmCancel(t.code, () => cancelTicket(t.code))}
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : orders.length === 0 ? (
        empty("Belum ada pesanan produk.", "/produk", "Lihat produk")
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => {
            const wait = o.status === "menunggu";
            const off = o.status === "dibatalkan";
            return (
              <li key={o.id} className={`${panel} flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5`}>
                <ProductThumb id={o.productId} />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="text-[15px] font-semibold leading-snug">{o.title}</p>
                  <p className="text-[13px] text-text-muted">
                    {num(o.qty)} {o.unit}, oleh {o.seller}. Dikirim ke {o.address}
                  </p>
                  <p className="text-[12px] text-text-muted">
                    <span className="font-medium tabular-nums text-text">{o.id}</span>, {priceLabel(o.amount)}, dipesan {fmtStamp(o.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusPill tone={off ? "idle" : wait ? "wait" : "ok"}>{ORDER_STATUS_LABEL[o.status]}</StatusPill>
                  {wait && (
                    <Link href={`/pembayaran?jenis=produk&id=${o.id}`} className={`${act} bg-brand text-on-dark hover:bg-brand-hover`}>
                      Bayar
                    </Link>
                  )}
                  {!off && !wait && (
                    <Link href={dokUrl("nota-produk", o.id)} className={`${act} bg-brand text-on-dark hover:bg-brand-hover`}>
                      Nota
                    </Link>
                  )}
                  {wait && confirmCancel(o.id, () => cancelOrder(o.id))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p role="alert" className="min-h-4 text-[13px] text-text-soft">
        {err}
      </p>
    </PabrikPage>
  );
}

function ProductThumb({ id }: { id: string }) {
  const src = useProducts().find((p) => p.id === id)?.image;
  return (
    <span className="relative size-14 shrink-0 overflow-hidden rounded-[2px] bg-thumb-empty">
      {src && <Image src={src} alt="" fill sizes="56px" className="object-cover" />}
    </span>
  );
}
