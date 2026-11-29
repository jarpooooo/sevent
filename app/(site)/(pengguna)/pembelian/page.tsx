import type { Metadata } from "next";
import PembelianView from "../../../features/bayar/PembelianView";

export const metadata: Metadata = {
  title: "Pembelian saya | Kainara",
  description: "Tiket workshop dan pesanan produk milikmu.",
};

export default function Page() {
  return (
    <main>
      <PembelianView />
    </main>
  );
}
