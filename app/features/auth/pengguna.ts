"use client";

import { useMemo, useSyncExternalStore } from "react";
import { notify } from "../notif/store";
import { login, useSession } from "./session";
import { CLOUD } from "../../lib/cloud/config";
import { makeDataStore } from "../../lib/cloud/store";
import { makeStore } from "../../lib/local-store";
import { type CloudUserDoc, cloudVerified, useCloudUser, verifiedAtOf } from "./cloud-state";

/**
 * Akun Pengguna (peserta workshop): daftar dan masuk dengan email + kata sandi.
 * shortcut: disimpan di localStorage browser ini (sama seperti pesanan dan profil demo), kata sandi
 * di-hash SHA-256; ganti ke Firebase Auth email/password + sendEmailVerification saat ada backend.
 * `verifiedAt` kosong atau `suspendedAt` terisi = belum aktif untuk membeli tiket workshop / produk.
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

const KEY = "kn-pengguna-v1";
const EMPTY: PenggunaAkun[] = [];
export const DEMO_PENGGUNA = { name: "Peserta Contoh", email: "peserta@contoh.id", password: "demo1234" };

const { read, write, subscribe } = makeStore<PenggunaAkun>(KEY, EMPTY);

/* ---- mode Firebase: akun Pengguna ada di koleksi `users` (hanya Admin yang membaca semuanya) ---- */
type UserRow = CloudUserDoc & { id: string };
const usersStore = makeDataStore<UserRow>({
  local: { key: "kn-cloud-users-unused", seed: [] },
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

/** Tindakan Admin di mode Firebase: ditulis ke `users/{id}`; aturan Firestore memastikan hanya Admin yang boleh. */
const cloudAdmin = (id: string, status: "aktif" | "belum" | "ditangguhkan", reason: string) =>
  void import("./cloud-auth").then((m) => m.cloudAdminSetPengguna(id, status, reason)).catch((e) => console.warn("Tindakan Admin gagal", e));

const norm = (email: string) => email.trim().toLowerCase();

async function hashOf(email: string, password: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${norm(email)}:${password}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

const startSession = (a: PenggunaAkun) => login("pengguna", { uid: a.id, name: a.name, email: a.email, provider: "demo" });

export type AuthResult = { ok: true; account: PenggunaAkun } | { ok: false; error: string };

export async function registerPengguna(name: string, email: string, password: string): Promise<AuthResult> {
  if (name.trim().length < 2) return { ok: false, error: "Isi nama lengkapmu." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return { ok: false, error: "Format email belum benar." };
  if (password.length < 8) return { ok: false, error: "Kata sandi minimal 8 karakter." };
  if (read().some((a) => a.email === norm(email))) return { ok: false, error: "Email ini sudah terdaftar. Silakan masuk." };
  const account: PenggunaAkun = {
    id: `pg-${Date.now().toString(36)}`,
    name: name.trim(),
    email: norm(email),
    hash: await hashOf(email, password),
    createdAt: new Date().toISOString(),
  };
  write([...read(), account]);
  startSession(account);
  return { ok: true, account };
}

export async function signInPengguna(email: string, password: string): Promise<AuthResult> {
  const a = read().find((x) => x.email === norm(email));
  if (!a || a.hash !== (await hashOf(email, password))) return { ok: false, error: "Email atau kata sandi salah." };
  startSession(a);
  return { ok: true, account: a };
}

/** Akun demo Pengguna: dibuat sekali, belum terverifikasi, supaya alur blokir verifikasi bisa dicoba. */
export async function signInDemoPengguna(): Promise<AuthResult> {
  if (!read().some((a) => a.email === DEMO_PENGGUNA.email)) {
    return registerPengguna(DEMO_PENGGUNA.name, DEMO_PENGGUNA.email, DEMO_PENGGUNA.password);
  }
  return signInPengguna(DEMO_PENGGUNA.email, DEMO_PENGGUNA.password);
}

/** Cocokkan ulang email + kata sandi akun yang sedang masuk. Kode verifikasi dicek pemanggil. */
export async function checkCredentials(id: string, email: string, password: string): Promise<string | null> {
  const a = read().find((x) => x.id === id);
  if (!a) return "Akun tidak ditemukan. Masuk ulang.";
  if (a.email !== norm(email)) return "Email tidak sama dengan email akunmu.";
  if (a.hash !== (await hashOf(email, password))) return "Kata sandi salah.";
  return null;
}

export function markVerified(id: string) {
  write(read().map((a) => (a.id === id && !a.verifiedAt ? { ...a, verifiedAt: new Date().toISOString() } : a)));
}

/**
 * Sinkronkan akun Pengguna yang masuk lewat Google Firebase Auth ke daftar lokal.
 * Email Google sudah terverifikasi oleh penyedia OAuth, sehingga `verifiedAt` otomatis terisi.
 */
export function ensureGooglePengguna(p: { uid: string; name: string; email: string }): PenggunaAkun {
  // mode Firebase: akun sudah ada di `users/{uid}` (dibuat saat masuk Google), tidak ada daftar lokal
  if (CLOUD) return { id: p.uid, name: p.name, email: norm(p.email), hash: "", createdAt: new Date().toISOString(), provider: "google" };
  const list = read();
  const now = new Date().toISOString();
  const email = norm(p.email);
  const existing = list.find((a) => a.id === p.uid);
  if (existing) {
    const next: PenggunaAkun = {
      ...existing,
      name: p.name.trim() || existing.name,
      email: email || existing.email,
      provider: "google",
      verifiedAt: existing.verifiedAt ?? now,
    };
    write(list.map((a) => (a.id === p.uid ? next : a)));
    return next;
  }
  const account: PenggunaAkun = {
    id: p.uid,
    name: p.name.trim() || email || "Pengguna",
    email,
    hash: "",
    createdAt: now,
    verifiedAt: now,
    provider: "google",
  };
  write([...list, account]);
  return account;
}

/** Dibaca langsung dari daftar akun, bukan dari sesi, supaya status tidak bisa dipalsukan lewat sesi. */
export const isVerified = (id: string | undefined) => {
  if (!id) return false;
  if (CLOUD) return cloudVerified(id);
  const a = read().find((x) => x.id === id);
  return !!a && !!a.verifiedAt && !a.suspendedAt;
};

/** Semua akun Pengguna yang tersimpan di browser ini (dipakai Panel Admin). */
export const useAllPengguna = () =>
  useSyncExternalStore(CLOUD ? cloudAkun.subscribe : subscribe, CLOUD ? cloudAkun.read : read, () => EMPTY);

/** Tindakan Admin: verifikasi manual akun Pengguna. */
export function adminVerifyPengguna(id: string) {
  if (CLOUD) return cloudAdmin(id, "aktif", "");
  const now = new Date().toISOString();
  write(
    read().map((a) =>
      a.id === id ? { ...a, verifiedAt: a.verifiedAt ?? now, suspendedAt: undefined, suspendReason: undefined } : a,
    ),
  );
  notify(id, "Akun diverifikasi Admin", "Akunmu kini aktif untuk mendaftar workshop dan belanja produk UMKM.", "/workshop");
}

/** Tindakan Admin: ubah status akun Pengguna secara manual (terverifikasi, belum verifikasi, ditangguhkan). */
export function adminSetPengguna(id: string, status: "aktif" | "belum" | "ditangguhkan", reason = "") {
  if (CLOUD) {
    const why = reason.trim() || "Aktivitas akun sedang ditinjau oleh Admin Kainara.";
    cloudAdmin(id, status, why);
    if (status === "aktif") notify(id, "Akun diverifikasi Admin", "Akunmu kini aktif untuk mendaftar workshop dan belanja produk UMKM.", "/workshop");
    else if (status === "belum") notify(id, "Verifikasi akun perlu diperbarui", "Admin meminta verifikasi ulang akunmu sebelum bertransaksi kembali.", "/verifikasi");
    else notify(id, "Akun ditangguhkan sementara", why, "/profil");
    return;
  }
  const now = new Date().toISOString();
  const clean = reason.trim() || "Aktivitas akun sedang ditinjau oleh Admin Kainara.";
  write(
    read().map((a) => {
      if (a.id !== id) return a;
      if (status === "aktif") return { ...a, verifiedAt: a.verifiedAt ?? now, suspendedAt: undefined, suspendReason: undefined };
      if (status === "belum") return { ...a, verifiedAt: undefined, suspendedAt: undefined, suspendReason: undefined };
      return { ...a, suspendedAt: now, suspendReason: clean };
    }),
  );
  if (status === "aktif") notify(id, "Akun diverifikasi Admin", "Akunmu kini aktif untuk mendaftar workshop dan belanja produk UMKM.", "/workshop");
  else if (status === "belum") notify(id, "Verifikasi akun perlu diperbarui", "Admin meminta verifikasi ulang akunmu sebelum bertransaksi kembali.", "/verifikasi");
  else notify(id, "Akun ditangguhkan sementara", clean, "/profil");
}

/** Tindakan Admin: cabut status verifikasi akun Pengguna agar perlu verifikasi ulang. */
export function adminRevokePengguna(id: string) {
  if (CLOUD) return cloudAdmin(id, "belum", "");
  write(read().map((a) => (a.id === id ? { ...a, verifiedAt: undefined } : a)));
  notify(id, "Verifikasi akun perlu diperbarui", "Admin meminta verifikasi ulang akunmu sebelum bertransaksi kembali.", "/verifikasi");
}

/** Tindakan Admin: tangguhkan akun Pengguna sementara. */
export function adminSuspendPengguna(id: string, reason: string) {
  if (CLOUD) return cloudAdmin(id, "ditangguhkan", reason.trim() || "Aktivitas akun sedang ditinjau oleh Admin Kainara.");
  const clean = reason.trim() || "Aktivitas akun sedang ditinjau oleh Admin Kainara.";
  write(
    read().map((a) =>
      a.id === id ? { ...a, suspendedAt: new Date().toISOString(), suspendReason: clean } : a,
    ),
  );
  notify(id, "Akun ditangguhkan sementara", clean, "/profil");
}

/** Tindakan Admin: aktifkan kembali akun Pengguna yang ditangguhkan. */
export function adminUnsuspendPengguna(id: string) {
  if (CLOUD) return cloudAdmin(id, "aktif", "");
  write(read().map((a) => (a.id === id ? { ...a, suspendedAt: undefined, suspendReason: undefined } : a)));
  notify(id, "Akun diaktifkan kembali", "Penangguhan selesai. Kamu bisa kembali mendaftar workshop dan belanja produk UMKM.", "/workshop");
}

/** Akun Pengguna yang sedang masuk (undefined = belum diketahui, null = bukan Pengguna). */
export function usePengguna(): PenggunaAkun | null | undefined {
  const s = useSession();
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  const cu = useCloudUser();
  return useMemo(() => {
    if (s === undefined) return undefined;
    if (s?.role !== "pengguna") return null;
    if (CLOUD) {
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
    }
    return all.find((a) => a.id === s.uid) ?? null;
  }, [s, all, cu]);
}
