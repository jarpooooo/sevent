"use client";

import { useMemo, useSyncExternalStore } from "react";
import { CLOUD } from "../../lib/cloud/config";

/**
 * Sesi login. Mendukung tiga jalur:
 *  - Login Google sungguhan (Firebase Auth + Firestore users/{uid}, provider: "google").
 *  - Akun demo lokal tanpa server (provider: "demo").
 *  - Akun Pengguna (peserta workshop) dengan email dan kata sandi, disimpan lokal (lihat pengguna.ts).
 * Navbar, profil, checkout, dan pembatas halaman mengikuti sesi ini.
 */
export type Role = "umkm" | "pabrik" | "admin" | "pengguna";
const ROLES: Role[] = ["umkm", "pabrik", "admin", "pengguna"];
export type AuthProviderKind = "google" | "demo" | "firebase";

export type Account = {
  role: Role;
  provider: AuthProviderKind;
  uid?: string;
  name: string;
  initials: string;
  photoURL?: string;
  /** teks pada chip akun di navbar */
  chip: string;
  kind: string;
  email: string;
  whatsapp: string;
  /** nama usaha; akun Google belum punya, diisi di profil */
  business: string;
  /** jabatan penanggung jawab (kolom tanda tangan dokumen) */
  jabatan: string;
  address: string;
  province: string;
  /** NIB contoh, hanya untuk akun demo */
  nib?: string;
};

export const ACCOUNTS: Record<Role, Account> = {
  umkm: {
    role: "umkm",
    provider: "demo",
    name: "Sari Jahit",
    initials: "SJ",
    chip: "Sari Jahit, UMKM",
    kind: "UMKM penjahit",
    email: "sari@jahit.contoh",
    whatsapp: "0812 3456 7890",
    business: "Sari Jahit Rumahan",
    jabatan: "Pemilik usaha",
    address: "Jl. Contoh No. 12, Bantul",
    province: "DI Yogyakarta",
    nib: "1234567890123",
  },
  pabrik: {
    role: "pabrik",
    provider: "demo",
    name: "Pabrik Contoh",
    initials: "PC",
    chip: "Pabrik Contoh, Pabrik",
    kind: "Pabrik",
    email: "kontak@pabrik.contoh",
    whatsapp: "0813 9876 5432",
    business: "CV Contoh Tekstil",
    jabatan: "Manajer produksi",
    address: "Jl. Industri Contoh No. 3, Kota Yogyakarta",
    province: "DI Yogyakarta",
    nib: "9876543210987",
  },
  admin: {
    role: "admin",
    provider: "demo",
    name: "Admin Kainara",
    initials: "AK",
    chip: "Admin Kainara",
    kind: "Admin platform",
    email: "admin@kainara.contoh",
    whatsapp: "0811 0000 1111",
    business: "Kainara",
    jabatan: "Admin platform",
    address: "Yogyakarta",
    province: "DI Yogyakarta",
  },
  pengguna: {
    role: "pengguna",
    provider: "demo",
    name: "Peserta Contoh",
    initials: "PC",
    chip: "Peserta Contoh, Pengguna",
    kind: "Peserta workshop",
    email: "peserta@contoh.id",
    whatsapp: "",
    business: "",
    jabatan: "",
    address: "",
    province: "DI Yogyakarta",
  },
};

const KEY = "cl-session-v1";

/** Sesi tersimpan. Akun demo hanya menyimpan peran; login Google menyimpan uid, nama, email, dan foto. */
export type SessionData = {
  role: Role;
  provider?: AuthProviderKind;
  uid?: string;
  name?: string;
  email?: string;
  photoURL?: string;
};

let raw: string | null | undefined;
let current: SessionData | null = null;
const subs = new Set<() => void>();

function parse(r: string | null): SessionData | null {
  if (!r) return null;
  if ((ROLES as string[]).includes(r)) return { role: r as Role, provider: "demo" };
  try {
    const j = JSON.parse(r) as SessionData;
    return ROLES.includes(j.role) ? j : null;
  } catch {
    return null;
  }
}

export function readSession(): SessionData | null {
  if (typeof window === "undefined") return null;
  const r = window.localStorage.getItem(KEY);
  if (r === raw) return current;
  raw = r;
  current = parse(r);
  return current;
}

/** Pemantau perubahan sesi untuk penyimpanan data (mode Firebase) yang perlu mengganti query saat pengguna masuk atau keluar. */
export const subscribeSession = (cb: () => void) => subscribe(cb);

function subscribe(cb: () => void) {
  subs.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    subs.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

/** undefined = belum diketahui (server dan hidrasi), null = belum login. Snapshot stabil selama sesi tak berubah. */
export function useSession(): SessionData | null | undefined {
  return useSyncExternalStore(subscribe, readSession, () => undefined);
}

export function useRole(): Role | null | undefined {
  const s = useSession();
  return s === undefined ? undefined : (s?.role ?? null);
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Akun yang ditampilkan: data contoh peran, ditimpa profil Google bila login lewat Firebase Auth. */
export function useAccount(): Account | null | undefined {
  const s = useSession();
  return useMemo(() => {
    if (s === undefined) return undefined;
    if (!s) return null;
    const base = ACCOUNTS[s.role];
    const provider: AuthProviderKind = s.provider ?? (s.email || s.uid ? "google" : "demo");
    if (!s.name) return { ...base, provider };
    return {
      ...base,
      provider,
      // akun Google: data demo tidak ikut, pengguna mengisi sendiri di profil
      business: "",
      jabatan: "",
      whatsapp: "",
      address: "",
      nib: undefined,
      uid: s.uid,
      name: s.name,
      initials: initialsOf(s.name) || base.initials,
      photoURL: s.photoURL,
      chip: `${s.name}, ${ROLE_LABEL[s.role]}`,
      email: s.email ?? base.email,
    };
  }, [s]);
}

export function login(
  role: Role,
  profile?: { uid?: string; name?: string; email?: string; photoURL?: string; provider?: AuthProviderKind },
) {
  const data: SessionData = {
    role,
    provider: profile?.provider ?? (profile?.name || profile?.uid ? "google" : "demo"),
    ...(profile?.uid ? { uid: profile.uid } : {}),
    ...(profile?.name ? { name: profile.name } : {}),
    ...(profile?.email ? { email: profile.email } : {}),
    ...(profile?.photoURL ? { photoURL: profile.photoURL } : {}),
  };
  window.localStorage.setItem(KEY, JSON.stringify(data));
  subs.forEach((f) => f());
}

let justLoggedOut = false;

export function logout() {
  justLoggedOut = true;
  setTimeout(() => (justLoggedOut = false), 1500);
  window.localStorage.removeItem(KEY);
  subs.forEach((f) => f());
  // mode Firebase: akhiri juga sesi Firebase Auth (dimuat malas supaya pengunjung biasa tidak menanggung JS Firebase)
  if (CLOUD) void import("./cloud-auth").then((m) => m.cloudSignOut()).catch(() => undefined);
}

/** Dibaca sekali oleh RoleGuard: setelah keluar, halaman akun mengarah ke beranda, bukan ke halaman masuk. */
export function takeLogoutFlag() {
  const v = justLoggedOut;
  justLoggedOut = false;
  return v;
}

/** Tujuan menu "halaman kerja" tiap peran. */
export const HOME_OF: Record<Role, string> = { umkm: "/katalog", pabrik: "/lot-saya", admin: "/admin", pengguna: "/beranda" };

export const ROLE_LABEL: Record<Role, string> = { umkm: "UMKM", pabrik: "Pabrik", admin: "Admin", pengguna: "Pengguna" };
