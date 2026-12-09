"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { LoadMore } from "../../components/ui/paging";
import { panel } from "../../components/ui/styles";
import { TabBar } from "../../components/ui/tabs";
import { LotReviewCard } from "../umkm/katalog/detail/Reviews";
import { useSellerLotReviews } from "../umkm/katalog/lot-reviews";
import LotTable from "./LotTable";
import { usePabrikLots } from "./lots-store";
import PabrikPage from "./PabrikPage";

export default function LotSayaView() {
  const [tab, setTab] = useState<"lot" | "ulasan">(useSearchParams().get("tab") === "ulasan" ? "ulasan" : "lot");
  return (
    <PabrikPage
      label="Lot saya"
      title="Lot saya"
      desc="Kelola lot sisa produksi pabrikmu. Lot Grade A dan B dijual berbayar, Perca gratis (Grade C, D, dan E) disalurkan Rp0. Penjualan dan potongan marketplace ada di Pendapatan pabrik."
      note={`Lot tersimpan di akunmu dan tayang di katalog UMKM setelah EXIM pabrik meloloskannya (Pemeriksaan EXIM, Lot untuk diperiksa). Indikator SDG 12 ada di Pendapatan pabrik; dokumen internal dan Compliance Lock ada di Pemeriksaan EXIM.`}
      action={
        <Link
          href="/lot-saya/tambah"
          className="self-start rounded-[2px] bg-brand px-[22px] py-[14px] text-[14px] font-medium leading-[17px] text-surface transition-colors hover:bg-brand-hover sm:self-auto"
        >
          + Tambah lot
        </Link>
      }
    >
      <TabBar
        label="Lot dan ulasan"
        value={tab}
        onChange={setTab}
        tabs={[
          { k: "lot", t: "Lot" },
          { k: "ulasan", t: "Ulasan" },
        ]}
      />
      {tab === "lot" ? <LotTable /> : <UlasanTab />}
    </PabrikPage>
  );
}

/** Tab Ulasan: baru membaca ulasan lot milik pabrik saat tab ini dibuka. Pabrik membalas dari sini. */
function UlasanTab() {
  const { items, hasMore, more } = useSellerLotReviews();
  const lots = usePabrikLots();
  return (
    <div className="flex flex-col">
      {items.length === 0 ? (
        <p className={`${panel} p-6 text-[15px] text-text-muted`}>Belum ada ulasan. UMKM bisa menulis ulasan setelah pesanan lotnya diterima.</p>
      ) : (
        <ul className={`${panel} px-6`}>
          {items.map(({ review, replies }) => (
            <LotReviewCard key={review.id} r={review} replies={replies} caption={lots.find((l) => l.id === review.lotSlug)?.name ?? "Lot"} />
          ))}
        </ul>
      )}
      <LoadMore hasMore={hasMore} onMore={more} noun="ulasan" />
    </div>
  );
}
