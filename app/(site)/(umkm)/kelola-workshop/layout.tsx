import type { Metadata } from "next";
import RoleGuard from "../../../features/auth/RoleGuard";

/** Kelola workshop: hanya UMKM. Tamu dialihkan ke halaman masuk, peran lain ke halaman kerjanya. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGuard mode="umkm">{children}</RoleGuard>;
}
