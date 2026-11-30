"use client";

import Link from "next/link";
import LotTable from "./LotTable";
import PabrikPage from "./PabrikPage";
import { CLOUD } from "../../lib/cloud/config";

export default function LotSayaView() {
  return (
    <PabrikPage
      label="Lot saya"
      title="Lot saya"
      desc="Kelola lot sisa produksi pabrikmu. Lot Grade A dan B dijual berbayar, Perca gratis (Grade C, D, dan E) disalurkan Rp0. Penjualan dan potongan marketplace ada di Pendapatan pabrik."
      note={`${CLOUD ? "Lot tersimpan di akunmu dan tayang setelah Admin menyetujui profil pabrik." : "Lot tersimpan di browser ini (demo)."} Indikator SDG 12 ada di Pendapatan pabrik; dokumen internal dan Compliance Lock ada di Pemeriksaan EXIM.`}
      action={
        <Link
          href="/lot-saya/tambah"
          className="self-start rounded-[2px] bg-brand px-[22px] py-[14px] text-[14px] font-medium leading-[17px] text-surface transition-colors hover:bg-brand-hover sm:self-auto"
        >
          + Tambah lot
        </Link>
      }
    >
      <LotTable />
    </PabrikPage>
  );
}
