"use client";

import { useSyncExternalStore } from "react";
import { CLOUD } from "../../lib/cloud/config";
import type { Role } from "./session";

/**
 * Status akun mode Firebase yang ringan (tanpa impor Firebase), dipakai hook di seluruh aplikasi.
 * Diisi oleh cloud-auth.ts, yang hanya dimuat saat mode Firebase menyala.
 *
 * Akun nyata: Firebase Auth untuk masuk, dokumen `users/{uid}` di Firestore untuk peran dan status.
 *  - Peran (umkm, pabrik, pengguna) dipilih saat daftar dan tidak bisa diubah klien; peran `admin` hanya bisa
 *    ditetapkan pemilik proyek di Firebase Console (lihat firestore.rules dan docs/backend-firebase.md).
 *  - Verifikasi email (semua peran selain admin): kode 6 digit (`emailVerifiedAt`, ditulis server) atau akun Google.
 *  - Persetujuan admin (UMKM dan Pabrik saja): `profiles/{uid}.approvedAt`, lihat akses.ts.
 *  - Penangguhan oleh Admin (`suspendedAt`) menonaktifkan pembelian tiket dan produk.
 */
export type CloudUserDoc = {
  role: Role;
  name: string;
  email: string;
  photoURL?: string;
  createdAt?: string;
  /** diisi klien setelah Firebase Auth memastikan email terverifikasi; aturan memeriksa token-nya */
  emailVerifiedAt?: string;
  adminVerifiedAt?: string;
  suspendedAt?: string;
  suspendReason?: string;
};

/** undefined = belum diketahui, null = belum masuk */
export type CloudUser = { uid: string; emailVerified: boolean; doc: CloudUserDoc | null } | null | undefined;

let current: CloudUser = undefined;
const subs = new Set<() => void>();

export const cloudState = () => current;
export const setCloudState = (next: CloudUser) => {
  current = next;
  subs.forEach((f) => f());
};

export function useCloudUser(): CloudUser {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => (CLOUD ? current : null),
    () => undefined,
  );
}

/** Status email: terverifikasi lewat kode 6 digit atau Google, dan tidak sedang ditangguhkan. Persetujuan admin untuk UMKM dan Pabrik terpisah (lihat akses.ts). */
export const verifiedAtOf = (u: CloudUser): string | undefined => {
  if (!u) return undefined;
  if (u.doc?.suspendedAt) return undefined;
  return u.doc?.emailVerifiedAt ?? (u.emailVerified ? (u.doc?.createdAt ?? new Date(0).toISOString()) : undefined);
};
export const cloudVerified = (uid: string | undefined) => !!uid && current?.uid === uid && !!verifiedAtOf(current);

/**
 * Status verifikasi akun yang sedang masuk, untuk semua peran. undefined = belum diketahui. Mode demo lokal selalu true.
 * Pengguna dan UMKM wajib terverifikasi (kode email atau persetujuan Admin) sebelum memakai fitur transaksi.
 */
export function useAkunTerverifikasi(): boolean | undefined {
  const u = useCloudUser();
  if (!CLOUD) return true;
  if (u === undefined) return undefined;
  if (u === null) return false;
  if (!u.doc) return undefined;
  return !!verifiedAtOf(u);
}
