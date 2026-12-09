"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Sesi login. Akunnya selalu Firebase Auth + Firestore users/{uid} (provider "google" atau "firebase" untuk email dan kata sandi).
 * Yang disimpan di browser hanya salinan ringkas sesi (peran, uid, nama) supaya halaman tidak berkedip saat dimuat;
 * kebenarannya tetap Firebase Auth dan Firestore. Navbar, profil, checkout, dan pembatas halaman mengikuti sesi ini.
 */
export type Role = "umkm" | "pabrik" | "admin" | "pengguna";
const ROLES: Role[] = ["umkm", "pabrik", "admin", "pengguna"];
export type AuthProviderKind = "google" | "firebase";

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
  nib?: string;
};

const ROLE_KIND: Record<Role, string> = { umkm: "UMKM", pabrik: "Pabrik", admin: "Admin platform", pengguna: "Peserta workshop" };

const KEY = "cl-session-v1";

/** Salinan sesi di browser: peran, uid, nama, email, dan foto. */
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

/** Akun yang ditampilkan di navbar dan profil, dari sesi Firebase. Data usaha (alamat, NIB, WhatsApp) diisi pemilik di profil. */
export function useAccount(): Account | null | undefined {
  const s = useSession();
  return useMemo(() => {
    if (s === undefined) return undefined;
    if (!s) return null;
    const provider: AuthProviderKind = s.provider ?? "firebase";
    const name = s.name || s.email || ROLE_LABEL[s.role];
    return {
      role: s.role,
      provider,
      uid: s.uid,
      name,
      initials: initialsOf(name) || ROLE_LABEL[s.role][0]!,
      photoURL: s.photoURL,
      chip: `${name}, ${ROLE_LABEL[s.role]}`,
      kind: ROLE_KIND[s.role],
      email: s.email ?? "",
      whatsapp: "",
      business: "",
      jabatan: "",
      address: "",
      province: "",
    };
  }, [s]);
}

export function login(
  role: Role,
  profile?: { uid?: string; name?: string; email?: string; photoURL?: string; provider?: AuthProviderKind },
) {
  const data: SessionData = {
    role,
    provider: profile?.provider ?? "firebase",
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
  void import("./cloud-auth").then((m) => m.cloudSignOut()).catch(() => undefined);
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
