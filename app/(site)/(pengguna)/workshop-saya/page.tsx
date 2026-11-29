import type { Metadata } from "next";
import PembelianView from "../../../features/bayar/PembelianView";

export const metadata: Metadata = {
  title: "Workshop saya | Kainara",
  description: "Tiket dan receipt workshop milikmu.",
};

/** Alamat lama tetap hidup: membuka Pembelian saya di tab tiket workshop. */
export default function Page() {
  return (
    <main>
      <PembelianView initial="workshop" />
    </main>
  );
}
