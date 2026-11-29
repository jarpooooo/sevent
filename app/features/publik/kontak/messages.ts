"use client";

import { useSyncExternalStore } from "react";

/**
 * Pesan dari halaman Kontak, disimpan di localStorage (demo, belum ada pengiriman email).
 * Pesan yang menyebut workshop tampil di halaman peserta workshop itu untuk UMKM penyelenggara.
 */
export type ContactMessage = {
  id: string;
  peran: string;
  nama: string;
  kontak: string;
  topik: string;
  pesan: string;
  workshopId?: string;
  userId?: string;
  createdAt: string;
};

const KEY = "kn-pesan-v1";
const EMPTY: ContactMessage[] = [];
let raw: string | null | undefined;
let list: ContactMessage[] = EMPTY;
const subs = new Set<() => void>();

function read(): ContactMessage[] {
  if (typeof window === "undefined") return EMPTY;
  const r = window.localStorage.getItem(KEY);
  if (r === raw) return list;
  raw = r;
  try {
    list = r ? (JSON.parse(r) as ContactMessage[]) : EMPTY;
  } catch {
    list = EMPTY;
  }
  return list;
}

function subscribe(cb: () => void) {
  subs.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    subs.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export const useMessages = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function addMessage(m: Omit<ContactMessage, "id" | "createdAt">) {
  const msg: ContactMessage = { ...m, id: `ps-${Date.now().toString(36)}`, createdAt: new Date().toISOString() };
  window.localStorage.setItem(KEY, JSON.stringify([msg, ...read()]));
  subs.forEach((f) => f());
  return msg;
}
