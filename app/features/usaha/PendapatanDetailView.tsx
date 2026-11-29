"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef } from "react";
import Counter from "../../components/ui/Counter";
import { Icon } from "../../components/ui/icons";
import { panel } from "../../components/ui/styles";
import { SALE_KIND_LABEL, umkmCommission } from "../../lib/domain/commerce";
import { rupiah } from "../../lib/format";
import InvoiceSheet from "../bayar/InvoiceSheet";
import { kindParam, usePayable } from "../bayar/payable";
import { PrintActions } from "../bayar/print";
import PabrikPage from "../pabrik/PabrikPage";
import { useHydrated } from "../workshop/store";
import { Missing } from "../workshop/ui";
import UsahaNav from "./UsahaNav";
import { useOwnerId } from "./useUsaha";
import { PageSkeleton } from "../../components/ui/Skeleton";

/** Detail satu transaksi untuk UMKM: rincian omzet, komisi 5%, pendapatan bersih, dan invoice yang bisa dicetak. */
export default function PendapatanDetailView() {
  const q = useSearchParams();
  const kind = kindParam(q.get("jenis"));
  const owner = useOwnerId();
  const hydrated = useHydrated();
  const p = usePayable(kind, q.get("id"));
  const sheet = useRef<HTMLDivElement>(null);

  if (!hydrated) return <PageSkeleton />;
  if (!p || !kind || p.sellerId !== owner || !p.paid || p.total === 0) {
    return <Missing title="Transaksi tidak ditemukan" text="Transaksi ini belum dibayar, bukan milik usahamu, atau sudah dihapus." href="/pendapatan" cta="Ke Pendapatan" />;
  }
  const komisi = umkmCommission(p.total);

  return (
    <PabrikPage
      nav={<UsahaNav />}
      label="Detail pendapatan"
      title={p.title}
      desc={`${SALE_KIND_LABEL[kind]}, dibayar ${p.buyer.name}. Invoice di bawah adalah bukti pembayaran pembeli kepada usahamu.`}
      note="Pembayaran adalah simulasi demo. Komisi 5% dipotong dari omzet, bukan dibebankan ke pembeli."
      action={
        <Link href={`/pendapatan?sumber=${kind}`} className="flex items-center gap-1.5 self-start text-[14px] font-medium text-brand hover:text-brand-hover sm:self-auto">
          <Icon name="arrow-left" size={14} />
          Pendapatan
        </Link>
      }
    >
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 print:hidden lg:sticky lg:top-28">
          <dl className={`${panel} flex flex-col gap-3 p-[25px] text-[14px]`}>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-text-muted">Omzet</dt>
              <dd className="font-display text-[26px] tabular-nums tracking-[-0.02em]">
                <Counter value={p.total} format={rupiah} />
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-muted">Komisi platform 5%</dt>
              <dd className="tabular-nums">-{rupiah(komisi)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
              <dt className="font-medium">Pendapatan bersih</dt>
              <dd className="font-display text-[22px] tabular-nums tracking-[-0.01em] text-brand">{rupiah(p.total - komisi)}</dd>
            </div>
          </dl>
          <PrintActions sheet={sheet} fileName={`invoice-${p.id}.pdf`} align="start" />
        </div>
        <InvoiceSheet ref={sheet} p={p} forSeller />
      </div>
    </PabrikPage>
  );
}
