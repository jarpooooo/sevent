"use client";

import { useSyncExternalStore } from "react";
import { makeStore } from "../../lib/local-store";

/**
 * Isi berkas bukti usaha yang diunggah UMKM atau pabrik, disimpan di localStorage browser ini (demo)
 * supaya Admin bisa membukanya dari panel. Gambar diperkecil dulu agar muat; PDF kecil disimpan apa adanya.
 * Berkas yang terlalu besar tetap tercatat namanya, tetapi isinya tidak tersimpan.
 */
export type Bukti = { key: string; name: string; type: "image" | "pdf"; data: string; size: number };

const EMPTY: Bukti[] = [];
const store = makeStore<Bukti>("kn-bukti-v1", EMPTY);

export const buktiKey = (kind: string, name: string) => `${kind}:${name}`;
export const useBukti = () => useSyncExternalStore(store.subscribe, store.read, () => EMPTY);

const MAX_SIDE = 1400;
const MAX_PDF = 1_200_000; // byte

const toDataUrl = (blob: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.82);
}

/** Simpan isi satu berkas. Mengembalikan false bila tidak bisa disimpan (terlalu besar, tipe lain, atau penyimpanan penuh). */
export async function saveBukti(kind: string, file: File): Promise<boolean> {
  try {
    const key = buktiKey(kind, file.name);
    let item: Bukti | null = null;
    if (file.type.startsWith("image/")) {
      const data = await shrink(file);
      item = { key, name: file.name, type: "image", data, size: file.size };
    } else if (file.type === "application/pdf" && file.size <= MAX_PDF) {
      item = { key, name: file.name, type: "pdf", data: await toDataUrl(file), size: file.size };
    }
    if (!item) return false;
    store.write([...store.read().filter((b) => b.key !== key), item]);
    return true;
  } catch {
    return false;
  }
}

export function removeBukti(kind: string, name: string) {
  const key = buktiKey(kind, name);
  if (store.read().some((b) => b.key === key)) store.write(store.read().filter((b) => b.key !== key));
}
