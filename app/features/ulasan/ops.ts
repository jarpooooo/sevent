"use client";

import { commitBatch } from "../../lib/cloud/store";
import { EDIT_MAX, editPatch, type Editable } from "../../lib/domain/reviews";
import { readSession } from "../auth/session";
import type { Result } from "../workshop/store";

/**
 * Tulis ulasan dan balasan (produk maupun lot) yang ditunggu sampai server menjawab. Bila aturan Firestore menolak atau
 * jaringan putus, pemanggil mendapat pesan galat; tampilan dipulihkan otomatis oleh listener.
 * shortcut: ulasan dari halaman "Muat lagi" (di luar 20 terbaru) baru terlihat berubah atau hilang setelah halaman dimuat
 * ulang, karena halaman itu dibaca sekali tanpa listener; pasang listener per halaman bila ini mengganggu.
 */
const FAILED = "Gagal menyimpan. Periksa koneksi lalu coba lagi.";
const done = (ok: boolean): Result<true> => (ok ? { ok: true, value: true } : { ok: false, error: FAILED });

/** Dokumen baru; id hanya dipakai sebagai id dokumen, tidak ikut disimpan di isinya. */
export async function createDoc(col: string, { id, ...data }: { id: string } & Record<string, unknown>): Promise<Result<true>> {
  return done(await commitBatch([{ col, id, data }]));
}

/** Ubah tulisan milik sendiri. Versi sekarang masuk riwayat, jadi pembaca tetap bisa melihat apa yang diubah. */
export async function editDoc(col: string, doc: Editable & { id: string }, authorId: string, next: { text: string; rating?: number }): Promise<Result<true>> {
  if (readSession()?.uid !== authorId) return { ok: false, error: "Hanya penulisnya yang bisa mengubah." };
  if ((doc.history?.length ?? 0) >= EDIT_MAX) return { ok: false, error: `Tulisan ini sudah diubah ${EDIT_MAX} kali, batas maksimal.` };
  if (next.text.trim() === doc.text && (next.rating ?? doc.rating) === doc.rating) return { ok: false, error: "Belum ada yang diubah." };
  return done(await commitBatch([{ col, id: doc.id, data: editPatch(doc, next, new Date().toISOString()), update: true }]));
}

/** Hapus beberapa dokumen sekaligus (ulasan beserta semua balasannya, atau satu balasan). */
export async function deleteDocs(authorId: string, docs: { col: string; id: string }[]): Promise<Result<true>> {
  if (readSession()?.uid !== authorId) return { ok: false, error: "Hanya penulisnya yang bisa menghapus." };
  // shortcut: satu batch maksimal 500 dokumen, cukup untuk satu utas; pecah per 500 bila utas bisa lebih panjang
  return done(await commitBatch(docs.map((d) => ({ ...d, data: null }))));
}
