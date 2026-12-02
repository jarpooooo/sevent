import type { Metadata } from "next";
import VerifikasiView from "../../../features/workshop/VerifikasiView";

export const metadata: Metadata = {
  title: "Verifikasi akun | Kainara",
  description: "Verifikasi email dan kata sandi sebelum membeli tiket workshop.",
};

export default function Page() {
  return (
    <main>
      <VerifikasiView />
    </main>
  );
}
