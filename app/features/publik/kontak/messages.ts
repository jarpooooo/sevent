"use client";

import { useSyncExternalStore } from "react";
import { makeStore } from "../../../lib/local-store";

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
const { read, write, subscribe } = makeStore<ContactMessage>(KEY, EMPTY);

export const useMessages = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function addMessage(m: Omit<ContactMessage, "id" | "createdAt">) {
  const msg: ContactMessage = { ...m, id: `ps-${Date.now().toString(36)}`, createdAt: new Date().toISOString() };
  write([msg, ...read()]);
  return msg;
}
