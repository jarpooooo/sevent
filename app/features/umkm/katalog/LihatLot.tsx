"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { relatedLots } from "../../../lib/domain/lots";
import LotDetail from "./LotDetail";
import { useLotBySlug, useLotList, useLotsReady } from "./lots-cloud";

/** Halaman detail lot berparameter (?s=slug) untuk mode Firebase. */
export default function LihatLot() {
  const slug = useSearchParams().get("s");
  const lot = useLotBySlug(slug);
  const lots = useLotList();
  const ready = useLotsReady();
  if (!lot) {
    return (
      <section className="pt-[72px]">
        <div className="mx-auto flex min-h-[50svh] max-w-[1440px] flex-col items-start gap-4 px-5 pb-24 pt-12 sm:px-10 lg:px-16">
          {ready ? (
            <>
              <h1 className="font-display text-[clamp(32px,4vw,44px)] leading-[1.1] tracking-[-0.03em]">Lot tidak ditemukan</h1>
              <p className="max-w-[520px] text-[15px] leading-[22px] text-text-muted">Lot ini sudah tidak tayang atau alamatnya salah.</p>
              <Link href="/katalog" className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-surface hover:bg-brand-hover">
                Kembali ke katalog
              </Link>
            </>
          ) : null}
        </div>
      </section>
    );
  }
  return <LotDetail lot={lot} related={relatedLots(lots, lot)} />;
}
