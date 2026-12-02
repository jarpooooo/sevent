"use client";

import { CLOUD } from "../../lib/cloud/config";
import { useProfil } from "../akun/profil";
import { useAkunTerverifikasi } from "./cloud-state";
import { useRole } from "./session";

/**
 * Dua status akun (mode Firebase):
 *  - email: email terverifikasi (kode 6 digit atau Google). Wajib untuk Pengguna, UMKM, dan Pabrik.
 *  - admin: profil usaha disetujui admin (`profiles/{uid}.approvedAt`). Wajib hanya untuk UMKM dan Pabrik; Pengguna tidak.
 * `ok` = boleh memakai fitur transaksi. `tahan` menyebut langkah yang masih kurang. undefined = belum diketahui.
 * Firestore rules menjaga hal yang sama di sisi server; hook ini hanya untuk tampilan.
 */
export type Akses = {
  email: boolean | undefined;
  /** null = tidak berlaku (Pengguna dan Admin) */
  admin: boolean | null | undefined;
  ok: boolean | undefined;
  tahan: "email" | "admin" | null;
};

export function useAkses(): Akses {
  const role = useRole();
  const email = useAkunTerverifikasi();
  const usaha = role === "umkm" || role === "pabrik";
  const profil = useProfil(usaha ? role : "umkm");
  if (!CLOUD) return { email: true, admin: usaha ? true : null, ok: true, tahan: null };
  const admin: boolean | null | undefined = !usaha ? null : profil === undefined ? undefined : !!profil?.approvedAt;
  if (email === undefined || admin === undefined) return { email, admin, ok: undefined, tahan: null };
  const tahan = !email ? "email" : admin === false ? "admin" : null;
  return { email, admin, ok: tahan === null, tahan };
}
