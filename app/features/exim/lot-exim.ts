"use client";

import { useMemo, useState } from "react";
import type { LotCustoms } from "../../lib/domain/types";
import { patchLotFields, useMyLots } from "../umkm/katalog/lots-cloud";
import { cancelLotOrder, openOrdersOfLot } from "../umkm/pesanan/orders";
import { customsComplete, customsOf, EMPTY_CUSTOMS, readLotCustoms, useLotCustomsStore } from "../pabrik/lotdoc";

/** Isian yang boleh diisi otomatis dari pemeriksaan EXIM sebelumnya. Nomor dokumen, jumlah, dan berat khas per lot, jadi tidak ikut. */
export type Riwayat = Pick<LotCustoms, "hsCode" | "negaraAsal" | "asalBahan" | "kemasanJenis"> & {
  /** nama lot sumber data */
  dari: string;
  /** true bila bahannya sama dengan lot ini; HS Code hanya diambil dari bahan yang sama */
  sama: boolean;
};

/**
 * Data kepabeanan dari lot terakhir yang sudah lolos EXIM (tayang) dan datanya lengkap, supaya pabrik tidak mengetik ulang.
 * Prioritas bahan yang sama; kalau tidak ada, isian selain HS Code diambil dari lot lolos terbaru. HS Code tidak pernah
 * dipinjam dari bahan lain.
 */
export function useRiwayatExim(material: string | undefined, exceptSlug?: string): Riwayat | null {
  const lots = useMyLots();
  const store = useLotCustomsStore();
  return useMemo(() => {
    const lolos = lots
      .filter((l) => l.slug !== exceptSlug && (l.eximAt || l.status === "tayang") && customsComplete(customsOf(store, l.slug)))
      .sort((a, b) => lotWaktu({ ...b, createdAt: b.eximAt ?? b.createdAt }) - lotWaktu({ ...a, createdAt: a.eximAt ?? a.createdAt }));
    const sama = lolos.find((l) => l.material === material);
    const pakai = sama ?? lolos[0];
    if (!pakai) return null;
    const c = customsOf(store, pakai.slug);
    return { hsCode: sama ? c.hsCode : "", negaraAsal: c.negaraAsal, asalBahan: c.asalBahan, kemasanJenis: c.kemasanJenis, dari: pakai.title, sama: !!sama };
  }, [lots, store, material, exceptSlug]);
}

type Kunci = keyof Riwayat & keyof LotCustoms;
const OTOMATIS: Kunci[] = ["hsCode", "negaraAsal", "asalBahan", "kemasanJenis"];

/**
 * Isian kepabeanan yang tampil dan disimpan: apa yang sudah diisi pengguna, dan untuk isian yang belum disentuh dan
 * masih kosong, nilai dari pemeriksaan EXIM sebelumnya. Memakai turunan (bukan efek) supaya riwayat yang datang belakangan
 * langsung terpakai, dan isian yang sengaja dikosongkan pengguna tidak terisi lagi.
 */
export function useKepabeanan(base: LotCustoms, riwayat: Riwayat | null) {
  const [disentuh, setDisentuh] = useState<ReadonlySet<string>>(new Set());
  const nilai = useMemo(() => {
    const out: LotCustoms = { ...EMPTY_CUSTOMS, ...base };
    if (riwayat) for (const k of OTOMATIS) if (!disentuh.has(k) && !String(out[k]).trim()) (out as Record<Kunci, string>)[k] = riwayat[k];
    return out;
  }, [base, riwayat, disentuh]);
  const diisiOtomatis = (k: Kunci) => !!riwayat && !disentuh.has(k) && !String(base[k]).trim() && !!riwayat[k];
  const sentuh = (k: string) => setDisentuh((s) => (s.has(k) ? s : new Set(s).add(k)));
  return { nilai, diisiOtomatis, sentuh };
}

/**
 * Pemeriksaan EXIM tingkat lot. Lot baru masuk berstatus "menunggu" dan baru tayang di katalog UMKM setelah EXIM
 * pabrik meloloskannya. Pemeriksaan per pesanan (sebelum barang keluar) tetap berjalan terpisah.
 */
/**
 * Waktu lot ditambahkan, untuk mengurutkan terbaru di atas. Lot lama tidak punya `createdAt`; slug lot buatan pabrik
 * berakhir dengan waktu dalam base36, jadi dipakai sebagai perkiraan. Lot tanpa keduanya dianggap paling lama.
 */
export function lotWaktu(l: { slug: string; createdAt?: string; eximAt?: string }): number {
  const t = l.createdAt ? Date.parse(l.createdAt) : NaN;
  if (Number.isFinite(t)) return t;
  const tail = parseInt(l.slug.split("-").pop() ?? "", 36);
  if (Number.isFinite(tail) && tail > 1.6e12 && tail < 4e12) return tail;
  const e = l.eximAt ? Date.parse(l.eximAt) : NaN;
  return Number.isFinite(e) ? e : 0;
}

export type HasilLot = { ok: true } | { ok: false; error: string };

/** EXIM meloloskan lot: data kepabeanan harus lengkap, lalu lot tayang. */
export async function eximLolos(slug: string): Promise<HasilLot> {
  if (!customsComplete(readLotCustoms(slug))) return { ok: false, error: "Lengkapi HS Code, asal bahan, dan negara asal lot dulu." };
  try {
    await patchLotFields(slug, { status: "tayang", eximAt: new Date().toISOString(), eximNote: "" });
    return { ok: true };
  } catch {
    return { ok: false, error: "Lot belum bisa ditayangkan. Coba lagi sebentar." };
  }
}

/**
 * EXIM menahan lot (menolak atau meminta dokumen): lot disembunyikan dari katalog, dan pesanan yang belum dibayar
 * dibatalkan supaya UMKM tidak membayar lot yang ditahan.
 */
export async function eximTahan(slug: string, note: string): Promise<HasilLot> {
  const alasan = note.trim();
  if (alasan.length < 5) return { ok: false, error: "Tulis alasan penahanan (minimal 5 karakter)." };
  try {
    for (const o of openOrdersOfLot(slug)) await cancelLotOrder(o.id, "pabrik");
    await patchLotFields(slug, { status: "menunggu", eximNote: alasan });
    return { ok: true };
  } catch {
    return { ok: false, error: "Lot belum bisa ditahan. Coba lagi sebentar." };
  }
}
