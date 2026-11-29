"use client";

import { forwardRef } from "react";
import { KainaraWordmark } from "../../components/brand/KainaraLogo";
import { StatusPill } from "../../components/ui/table";
import { umkmCommission } from "../../lib/domain/commerce";
import { num, rupiah } from "../../lib/format";
import { fmtStamp } from "../workshop/ui";
import type { Payable } from "./payable";

const cell = "px-3 py-2.5 text-left align-top";

/**
 * Lembar invoice/nota pembayaran ke UMKM. Pembeli melihatnya sebagai "Nota pembayaran";
 * UMKM melihat "Invoice" yang sama plus rincian komisi platform 5% (`forSeller`).
 * Dicetak atau diunduh sebagai PDF lewat PrintActions.
 */
const InvoiceSheet = forwardRef<HTMLDivElement, { p: Payable; forSeller?: boolean }>(function InvoiceSheet({ p, forSeller = false }, ref) {
  const komisi = umkmCommission(p.total);
  return (
    <div ref={ref} className="overflow-hidden rounded-[2px] border border-line bg-card text-text print:border-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-7 pb-5 pt-7">
        <div className="flex flex-col items-start gap-3">
          <KainaraWordmark className="h-[22px] w-auto" />
          <div>
            <p className="font-display text-[26px] leading-none tracking-[-0.02em]">{forSeller ? "Invoice" : "Nota pembayaran"}</p>
            <p className="mt-1.5 text-[13px] tabular-nums text-text-muted">{p.nomor}</p>
          </div>
        </div>
        <StatusPill tone={p.paid ? "ok" : p.cancelled ? "idle" : "wait"}>{p.paid ? "Lunas" : p.statusLabel}</StatusPill>
      </div>

      <div aria-hidden="true" className="flex gap-[3px] px-7">
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 ${i % 7 === 3 ? "bg-accent" : "bg-brand"}`} />
        ))}
      </div>

      <div className="grid gap-6 px-7 py-6 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <p className="text-[12px] text-text-muted">Penjual</p>
          <p className="text-[15px] font-semibold">{p.seller}</p>
          <p className="text-[13px] text-text-muted">UMKM di Kainara</p>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-[12px] text-text-muted">Pembeli</p>
          <p className="text-[15px] font-semibold">{p.buyer.name}</p>
          <p className="text-[13px] text-text-muted">{p.buyer.email}</p>
          {p.buyer.address && <p className="text-[13px] text-text-muted">{p.buyer.address}</p>}
        </div>
      </div>

      <div className="px-7">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="bg-brand-soft/60 text-[12px] text-text-muted">
              <th className={`${cell} font-medium`}>Uraian</th>
              <th className={`${cell} text-right font-medium`}>Jumlah</th>
              <th className={`${cell} text-right font-medium`}>Harga</th>
              <th className={`${cell} text-right font-medium`}>Nilai</th>
            </tr>
          </thead>
          <tbody>
            {p.items.map((it) => (
              <tr key={it.uraian} className="border-b border-line">
                <td className={cell}>{it.uraian}</td>
                <td className={`${cell} text-right tabular-nums`}>
                  {num(it.qty)} {it.satuan}
                </td>
                <td className={`${cell} text-right tabular-nums`}>{rupiah(it.harga)}</td>
                <td className={`${cell} text-right tabular-nums`}>{rupiah(it.nilai)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-3 flex max-w-[320px] flex-col gap-2 text-[13px]">
          <div className="flex justify-between gap-4">
            <dt className="text-text-muted">Biaya platform untuk pembeli</dt>
            <dd className="tabular-nums">Rp0</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-line pt-2">
            <dt className="font-medium">Total dibayar</dt>
            <dd className="font-display text-[22px] tabular-nums tracking-[-0.01em] text-brand">{rupiah(p.total)}</dd>
          </div>
          {forSeller && (
            <>
              <div className="flex justify-between gap-4">
                <dt className="text-text-muted">Komisi platform 5%</dt>
                <dd className="tabular-nums">-{rupiah(komisi)}</dd>
              </div>
              <div className="flex justify-between gap-4 font-medium">
                <dt>Diterima UMKM</dt>
                <dd className="tabular-nums">{rupiah(p.total - komisi)}</dd>
              </div>
            </>
          )}
        </dl>
      </div>

      <dl className="mx-7 mt-6 border-t border-line pb-2">
        {(
          [
            ["Tanggal pesanan", fmtStamp(p.createdAt)],
            ["Tanggal bayar", p.paidAt ? fmtStamp(p.paidAt) : "Belum dibayar"],
            ["Metode bayar", "Virtual account lewat PJP (simulasi)"],
            ...(p.va ? ([["Nomor virtual account", p.va]] as [string, string][]) : []),
            ...p.extra,
            ...(p.note ? ([["Catatan pembeli", p.note]] as [string, string][]) : []),
          ] as [string, string][]
        ).map(([k, v]) => (
          <div key={k} className="grid gap-x-6 gap-y-0.5 border-b border-line py-2.5 last:border-b-0 sm:grid-cols-[170px_1fr]">
            <dt className="text-[12px] text-text-muted">{k}</dt>
            <dd className="text-[13px] font-medium tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <p className="border-t border-line bg-panel px-7 py-4 text-[12px] leading-5 text-text-muted">
        {forSeller
          ? "Invoice ini bukti pembayaran pembeli kepada UMKM lewat Kainara. Komisi platform 5% dipotong dari pendapatan UMKM, bukan dibebankan ke pembeli."
          : "Nota ini bukti pembayaranmu kepada UMKM lewat Kainara."}{" "}
        Pembayaran adalah simulasi demo, tidak ada uang yang bergerak.
      </p>
    </div>
  );
});

export default InvoiceSheet;
