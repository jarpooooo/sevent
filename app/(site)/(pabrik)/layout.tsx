import type { Metadata } from "next";
import RoleGuard from "../../features/auth/RoleGuard";
import VerifGate from "../../features/auth/VerifGate";

/** Area pabrik: lot, pesanan masuk, tagihan komisi. UMKM dialihkan ke Katalog, tamu ke halaman masuk.
 *  Seluruh area butuh akun pabrik terverifikasi. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard mode="pabrik">
      <VerifGate action="mengelola lot, pesanan, dan tagihan">{children}</VerifGate>
    </RoleGuard>
  );
}
