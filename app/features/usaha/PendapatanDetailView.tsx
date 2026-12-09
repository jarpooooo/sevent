"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Counter from "../../components/ui/Counter";
import { Icon } from "../../components/ui/icons";
import { panel } from "../../components/ui/styles";
import { SALE_KIND_LABEL, umkmCommission } from "../../lib/domain/commerce";
import { rupiah } from "../../lib/format";
import { kindParam, usePayable } from "../bayar/payable";
import { invoiceUsahaContext } from "../../lib/documents/context";
import { renderDocx } from "../../lib/documents/render";
import DocxPreview from "../dokumen/DocxPreview";
import { usePembelianDok } from "../dokumen/pembelian";
import PabrikPage from "../pabrik/PabrikPage";
import { useHydrated } from "../workshop/store";
import { Missing } from "../workshop/ui";
import { useOwnerId } from "./useUsaha";
import { PageSkeleton } from "../../components/ui/Skeleton";
import { PAY_NOTE } from "../../lib/pay-note";

/** Detail satu transaksi untuk UMKM: rincian omzet, komisi 5%, pendapatan bersih, dan invoice yang bisa dicetak. */
export default function PendapatanDetailView() {
  const q = useSearchParams();
  const kind = kindParam(q.get("jenis"));
  const owner = useOwnerId();
  const hydrated = useHydrated();
  const p = usePayable(kind, q.get("id"));
  const dok = usePembelianDok(kind ?? "produk", q.get("id"));

  if (!hydrated) return <PageSkeleton />;
  if (!p || !kind || p.sellerId !== owner || !p.paid || p.total === 0) {
    return <Missing title="Transaksi tidak ditemukan" text="Transaksi ini belum dibayar, bukan milik usahamu, atau sudah dihapus." href="/pendapatan" cta="Ke Pendapatan" />;
  }
  const komisi = umkmCommission(p.total);

  return (
    <PabrikPage
      label="Detail pendapatan"
      title={p.title}
      desc={`${SALE_KIND_LABEL[kind]}, dibayar ${p.buyer.name}. Invoice di bawah adalah bukti pembayaran pembeli kepada usahamu.`}
      note={`${PAY_NOTE} Komisi 5% dipotong dari omzet, bukan dibebankan ke pembeli.`}
      action={
        <Link href={`/pendapatan?sumber=${kind}`} className="flex items-center gap-1.5 self-start text-[14px] font-medium text-brand hover:text-brand-hover sm:self-auto">
          <Icon name="arrow-left" size={14} />
          Pendapatan
        </Link>
      }
    >
      <DocxPreview
        build={dok ? () => renderDocx(`invoice-usaha-${kind}`, invoiceUsahaContext({ ...dok.input, now: new Date() })) : null}
        buildKey={`${kind}-${JSON.stringify(dok?.input)}`}
        fileBase={`invoice-penjualan-${p.id}`}
        header={(actions) => (
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <dl className={`${panel} flex w-full flex-col gap-3 p-[25px] text-[14px] lg:max-w-[400px]`}>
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
            {actions}
          </div>
        )}
      />
    </PabrikPage>
  );
}
