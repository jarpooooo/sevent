import type { Metadata } from "next";
import { Suspense } from "react";
import PesertaView from "../../../../features/workshop/PesertaView";

export const metadata: Metadata = {
  title: "Peserta workshop | Kainara",
  description: "Daftar peserta dan cek kode receipt.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={null}>
        <PesertaView />
      </Suspense>
    </main>
  );
}
