"use client";

import { useSyncExternalStore } from "react";
import { login, useSession } from "./session";

/**
 * Akun Pengguna (peserta workshop): daftar dan masuk dengan email + kata sandi.
 * shortcut: disimpan di localStorage browser ini (sama seperti pesanan dan profil demo), kata sandi
 * di-hash SHA-256; ganti ke Firebase Auth email/password + sendEmailVerification saat ada backend.
 * `verifiedAt` kosong = belum terverifikasi: tidak boleh membeli tiket workshop.
 */
export type PenggunaAkun = {
  id: string;
  name: string;
  email: string;
  hash: string;
  createdAt: string;
  verifiedAt?: string;
};

const KEY = "kn-pengguna-v1";
const EMPTY: PenggunaAkun[] = [];
export const DEMO_PENGGUNA = { name: "Peserta Contoh", email: "peserta@contoh.id", password: "demo1234" };

let raw: string | null | undefined;
let list: PenggunaAkun[] = EMPTY;
const subs = new Set<() => void>();

function read(): PenggunaAkun[] {
  if (typeof window === "undefined") return EMPTY;
  const r = window.localStorage.getItem(KEY);
  if (r === raw) return list;
  raw = r;
  try {
    list = r ? (JSON.parse(r) as PenggunaAkun[]) : EMPTY;
  } catch {
    list = EMPTY;
  }
  return list;
}

function write(next: PenggunaAkun[]) {
  window.localStorage.setItem(KEY, JSON.stringify(next));
  subs.forEach((f) => f());
}

function subscribe(cb: () => void) {
  subs.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    subs.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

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

/** Dibaca langsung dari daftar akun, bukan dari sesi, supaya status tidak bisa dipalsukan lewat sesi. */
export const isVerified = (id: string | undefined) => !!id && !!read().find((a) => a.id === id)?.verifiedAt;

/** Akun Pengguna yang sedang masuk (undefined = belum diketahui, null = bukan Pengguna). */
export function usePengguna(): PenggunaAkun | null | undefined {
  const s = useSession();
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  if (s === undefined) return undefined;
  if (s?.role !== "pengguna") return null;
  return all.find((a) => a.id === s.uid) ?? null;
}
