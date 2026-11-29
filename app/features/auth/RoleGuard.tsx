"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { HOME_OF, type Role, takeLogoutFlag, useRole } from "./session";
import { PageSkeleton } from "../../components/ui/Skeleton";

/**
 * Pembatas akses untuk demo (bukan keamanan sungguhan; aturan data ada di store dan firestore.rules).
 *  - "not-pabrik"    : halaman pembeli bahan. Terbuka untuk tamu dan UMKM; peran lain dialihkan ke halaman kerjanya.
 *  - "tamu-pengguna" : beranda dan katalog workshop. Terbuka untuk tamu dan Pengguna; peran lain dialihkan.
 *  - peran (umkm, pabrik, admin, pengguna): hanya peran itu. Peran lain dialihkan ke halaman kerjanya, tamu ke halaman masuk.
 *  - "login"         : halaman akun. Tamu dialihkan ke halaman masuk.
 */
type Mode = "not-pabrik" | "tamu-pengguna" | Role | "login";

const OPEN: Partial<Record<Mode, Role>> = { "not-pabrik": "umkm", "tamu-pengguna": "pengguna" };

export default function RoleGuard({ mode, children }: { mode: Mode; children: React.ReactNode }) {
  const role = useRole();
  const router = useRouter();
  const open = OPEN[mode];

  let to: string | null = null;
  if (role === null) {
    if (!open) to = "/masuk";
  } else if (role && mode !== "login") {
    const ok = role === (open ?? mode);
    if (!ok) to = HOME_OF[role];
  }

  useEffect(() => {
    if (!to) return;
    // Baru saja keluar dari halaman akun: pulang ke beranda, bukan ke halaman masuk
    router.replace(to === "/masuk" && takeLogoutFlag() ? "/" : to);
  }, [to, router]);

  // Halaman terbuka tampil langsung (isi dirender server); halaman berperan menunggu peran diketahui
  const wait = open ? false : role === undefined;
  if (to || wait) return <PageSkeleton />;
  return <>{children}</>;
}
