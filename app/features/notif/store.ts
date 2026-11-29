"use client";

import { useSyncExternalStore } from "react";
import { type SessionData, useSession } from "../auth/session";

/**
 * Notifikasi transaksi (mis. "Pembayaran berhasil"), disimpan di localStorage per akun.
 * Kunci akun: uid, atau "umkm-demo" untuk UMKM demo (sama dengan pemilik workshop dan produk demo).
 */
export type Notif = { id: string; to: string; t: string; d: string; href?: string; at: string; read?: boolean };

const KEY = "kn-notif-v1";
const EMPTY: Notif[] = [];
let raw: string | null | undefined;
let list: Notif[] = EMPTY;
const subs = new Set<() => void>();

function read(): Notif[] {
  if (typeof window === "undefined") return EMPTY;
  const r = window.localStorage.getItem(KEY);
  if (r === raw) return list;
  raw = r;
  try {
    list = r ? (JSON.parse(r) as Notif[]) : EMPTY;
  } catch {
    list = EMPTY;
  }
  return list;
}

function write(next: Notif[]) {
  window.localStorage.setItem(KEY, JSON.stringify(next.slice(0, 100)));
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

export const accountKey = (s: SessionData | null | undefined) =>
  !s ? null : s.uid ?? (s.role === "umkm" ? "umkm-demo" : s.role);

export function notify(to: string, t: string, d: string, href?: string) {
  write([{ id: `nt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, to, t, d, href, at: new Date().toISOString() }, ...read()]);
}

export function markAllRead(to: string) {
  if (!read().some((n) => n.to === to && !n.read)) return;
  write(read().map((n) => (n.to === to ? { ...n, read: true } : n)));
}

/** Notifikasi untuk akun yang sedang masuk, terbaru dulu. */
export function useMyNotifs(): Notif[] {
  const key = accountKey(useSession());
  const all = useSyncExternalStore(subscribe, read, () => EMPTY);
  return key ? all.filter((n) => n.to === key) : EMPTY;
}
