import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../components/ui/Skeleton";
import ReceiptView from "../../../../features/workshop/ReceiptView";

export const metadata: Metadata = {
  title: "Receipt workshop | Kainara",
  description: "Bukti pendaftaran workshop offline.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <ReceiptView />
      </Suspense>
    </main>
  );
}
