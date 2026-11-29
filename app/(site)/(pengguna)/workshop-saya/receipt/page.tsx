import type { Metadata } from "next";
import { Suspense } from "react";
import ReceiptView from "../../../../features/workshop/ReceiptView";

export const metadata: Metadata = {
  title: "Receipt workshop | Kainara",
  description: "Bukti pendaftaran workshop offline.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={null}>
        <ReceiptView />
      </Suspense>
    </main>
  );
}
