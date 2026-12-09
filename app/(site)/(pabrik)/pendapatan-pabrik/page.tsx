import type { Metadata } from "next";
import { Suspense } from "react";
import PendapatanPabrikView from "../../../features/pabrik/PendapatanPabrikView";

export const metadata: Metadata = {
  title: "Pendapatan pabrik | Kainara",
  description: "Penjualan lot Grade A dan B, potongan marketplace 5% di setiap penjualan, dan yang diterima pabrik.",
};

export default function PendapatanPabrikPage() {
  return (
    <Suspense>
      <PendapatanPabrikView />
    </Suspense>
  );
}
