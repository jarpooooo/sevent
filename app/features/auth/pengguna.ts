"use client";

import { useMemo, useSyncExternalStore } from "react";
import { notify } from "../notif/store";
import { useSession } from "./session";
import { makeDataStore } from "../../lib/cloud/store";
import { type CloudUserDoc, cloudVerified, useCloudUser, verifiedAtOf } from "./cloud-state";

/**
 * Akun Pengguna (peserta workshop dan pembeli produk). Akunnya Firebase Auth + dokumen `users/{uid}`.
 * `verifiedAt` kosong atau `suspendedAt` terisi = belum aktif untuk membeli tiket workshop atau produk.
 */
export type PenggunaAkun = {
  id: string;
  name: string;
  email: string;
  hash: string;
  createdAt: string;
  verifiedAt?: string;
  provider?: "google" | "email";
  /** ISO, terisi bila akun ditangguhkan sementara oleh Admin */
  suspendedAt?: string;
  suspendReason?: string;
};

const EMPTY: PenggunaAkun[] = [];

/* ---- akun Pengguna ada di koleksi `users` (hanya Admin yang membaca semuanya) ---- */
type UserRow = CloudUserDoc & { id: string };
const usersStore = makeDataStore<UserRow>({
  cloud: { collection: "users", idField: "id", scope: (s) => (s?.role === "admin" ? [["role", "==", "pengguna"]] : null) },
});
const rowToAkun = (r: UserRow): PenggunaAkun => ({
  id: r.id,
  name: r.name,
  email: r.email,
  hash: "",
  createdAt: r.createdAt ?? "",
  verifiedAt: r.emailVerifiedAt ?? r.adminVerifiedAt,
  provider: "email",
  suspendedAt: r.suspendedAt,
  suspendReason: r.suspendReason,
});
const cloudAkun = (() => {
  let src: UserRow[] | undefined;
  let out: PenggunaAkun[] = EMPTY;
  return {
    read: () => {
      const cur = usersStore.read();
      if (cur !== src) {
        src = cur;
        out = cur.map(rowToAkun);
      }
      return out;
    },
    subscribe: usersStore.subscribe,
  };
})();

/** Tindakan Admin: ditulis ke `users/{id}`; aturan Firestore memastikan hanya Admin yang boleh. */
const cloudAdmin = (id: string, status: "aktif" | "belum" | "ditangguhkan", reason: string) =>
  void import("./cloud-auth").then((m) => m.cloudAdminSetPengguna(id, status, reason)).catch((e) => console.warn("Tindakan Admin gagal", e));

const norm = (email: string) => email.trim().toLowerCase();

export type AuthResult = { ok: true; account: PenggunaAkun } | { ok: false; error: string };

/** Akun Pengguna dari login Google: dokumennya sudah ada di `users/{uid}` (dibuat saat masuk). Email Google sudah terverifikasi penyedia. */
export function ensureGooglePengguna(p: { uid: string; name: string; email: string }): PenggunaAkun {
  return { id: p.uid, name: p.name, email: norm(p.email), hash: "", createdAt: new Date().toISOString(), provider: "google" };
}

/** Status verifikasi diambil dari akun yang sedang masuk, bukan dari sesi lokal, supaya tidak bisa dipalsukan. */
export const isVerified = (id: string | undefined) => !!id && cloudVerified(id);

/** Semua akun Pengguna (dipakai Panel Admin). */
export const useAllPengguna = () => useSyncExternalStore(cloudAkun.subscribe, cloudAkun.read, () => EMPTY);

/** Tindakan Admin: verifikasi manual akun Pengguna. */
export function adminVerifyPengguna(id: string) {
  cloudAdmin(id, "aktif", "");
}

/** Tindakan Admin: ubah status akun Pengguna secara manual (terverifikasi, belum verifikasi, ditangguhkan). */
export function adminSetPengguna(id: string, status: "aktif" | "belum" | "ditangguhkan", reason = "") {
  const why = reason.trim() || "Aktivitas akun sedang ditinjau oleh Admin Kainara.";
  cloudAdmin(id, status, why);
  if (status === "aktif") notify(id, "Akun diverifikasi Admin", "Akunmu kini aktif untuk mendaftar workshop dan belanja produk UMKM.", "/workshop");
  else if (status === "belum") notify(id, "Verifikasi akun perlu diperbarui", "Admin meminta verifikasi ulang akunmu sebelum bertransaksi kembali.", "/verifikasi");
  else notify(id, "Akun ditangguhkan sementara", why, "/profil");
}

/** Tindakan Admin: cabut status verifikasi akun Pengguna agar perlu verifikasi ulang. */
export function adminRevokePengguna(id: string) {
  cloudAdmin(id, "belum", "");
}

/** Tindakan Admin: tangguhkan akun Pengguna sementara. */
export function adminSuspendPengguna(id: string, reason: string) {
  cloudAdmin(id, "ditangguhkan", reason.trim() || "Aktivitas akun sedang ditinjau oleh Admin Kainara.");
}

/** Tindakan Admin: aktifkan kembali akun Pengguna yang ditangguhkan. */
export function adminUnsuspendPengguna(id: string) {
  cloudAdmin(id, "aktif", "");
}

/** Akun Pengguna yang sedang masuk (undefined = belum diketahui, null = bukan Pengguna). */
export function usePengguna(): PenggunaAkun | null | undefined {
  const s = useSession();
  const cu = useCloudUser();
  return useMemo(() => {
    if (s === undefined) return undefined;
    if (s?.role !== "pengguna") return null;
    if (cu === undefined || !cu || !cu.doc) return cu === undefined || (cu && !cu.doc) ? undefined : null;
    return {
      id: cu.uid,
      name: cu.doc.name,
      email: cu.doc.email,
      hash: "",
      createdAt: cu.doc.createdAt ?? "",
      verifiedAt: verifiedAtOf({ ...cu, doc: { ...cu.doc, suspendedAt: undefined } }),
      provider: s.provider === "google" ? "google" : "email",
      suspendedAt: cu.doc.suspendedAt,
      suspendReason: cu.doc.suspendReason,
    };
  }, [s, cu]);
}
