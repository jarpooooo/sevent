import type { Metadata } from "next";
import { Suspense } from "react";
import BerhasilBayarView from "../../../../features/bayar/BerhasilBayarView";

export const metadata: Metadata = {
  title: "Pembayaran berhasil | Kainara",
  description: "Nota pembayaran dan tiket.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={null}>
        <BerhasilBayarView />
      </Suspense>
    </main>
  );
}
