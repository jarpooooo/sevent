import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../components/ui/Skeleton";
import BerhasilBayarView from "../../../../features/bayar/BerhasilBayarView";

export const metadata: Metadata = {
  title: "Pembayaran berhasil | Kainara",
  description: "Nota pembayaran dan tiket.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <BerhasilBayarView />
      </Suspense>
    </main>
  );
}
