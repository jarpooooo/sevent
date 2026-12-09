"use client";

import { useSyncExternalStore } from "react";
import { makeDataStore } from "../../lib/cloud/store";
import { type Account, readSession, type Role } from "../auth/session";

/** Kegiatan usaha pabrik menurut kelompok industri (Hulu: benang, Antara: kain, Hilir: garmen). */
export type SektorPabrik = "" | "hulu" | "antara" | "hilir";
export const SEKTOR_LABEL: Record<Exclude<SektorPabrik, "">, string> = {
  hulu: "Hulu, pemintalan benang",
  antara: "Antara, kain dan tekstil",
  hilir: "Hilir, garmen",
};

/**
 * Data profil yang diisi pengguna, tersimpan di dokumen `profiles/{uid}`; berkas bukti hanya dicatat namanya.
 * Semua field baru opsional supaya profil lama tetap valid. Tidak ada isian bawaan untuk NPWP, nomor izin,
 * kantor pabean, atau rekening: kolom itu kosong sampai diisi, dan dokumen menandainya "menunggu".
 */
export type Profil = {
  /** data verifikasi yang diubah pemilik setelah pengajuan: kapan dan bagian apa (dihapus Admin saat memeriksa) */
  perubahan?: { at: string; fields: string[] };
  person: string;
  business: string;
  phone: string;
  address: string;
  nib: string;
  docs: string[];
  /** ISO, terisi saat verifikasi dikirim */
  submittedAt?: string;
  /** ISO, terisi saat admin menyetujui */
  approvedAt?: string;
  /** catatan admin bila meminta revisi data */
  revisionNote?: string;
  /** kebutuhan material (UMKM): tahap 3 verifikasi */
  needs?: { fabric: string; minSize: string; monthlyKg: string; budget: string };

  /* ---- detail umum ---- */
  /** jabatan penanggung jawab: dipakai di kolom tanda tangan dokumen */
  jabatan?: string;
  /** email kontak dokumen; bawaan dari akun masuk */
  email?: string;
  /** NPWP 15 atau 16 digit. Wajib untuk pabrik (invoice), opsional untuk UMKM */
  npwp?: string;
  kota?: string;
  provinsi?: string;
  /** kode pos alamat (5 angka); untuk Pengguna dipakai pada alamat pengiriman */
  kodePos?: string;
  /** alamat kirim bila beda dari alamat usaha (UMKM) */
  alamatKirim?: string;

  /* ---- detail UMKM ---- */
  usaha?: {
    /** jenis usaha, mis. konveksi, penjahit rumahan, pengrajin perca */
    jenis: string;
    /** produk utama yang dibuat */
    produk: string;
    /** lama usaha, tahun */
    lamaTahun: string;
    /** jumlah pekerja */
    pekerja: string;
    /** akun usaha (Instagram, marketplace, atau situs) */
    akun: string;
  };

  /* ---- detail pabrik ---- */
  pabrik?: {
    sektor: SektorPabrik;
    /** true = pabrik Kawasan Berikat (izin KB & kantor pabean wajib); false = bukan Kawasan Berikat (opsional) */
    kawasanBerikat?: boolean;
    /** jenis sisa produksi utama, mis. perca cutting denim */
    jenisSisa: string;
    /** nomor izin fasilitas Kawasan Berikat (wajib jika kawasanBerikat true, opsional jika bukan) */
    nomorIzinKB: string;
    /** kantor pabean pengawas (wajib jika kawasanBerikat true, opsional jika bukan) */
    kantorPabean: string;
    /** petugas lapangan yang menyerahkan barang */
    picNama: string;
    picTelepon: string;
    /** jam serah terima atau pengambilan barang */
    jamAmbil: string;
    /** petugas EXIM pabrik: tercetak sebagai pemeriksa di dokumen kepabeanan */
    eximNama?: string;
    eximJabatan?: string;
  };
  /** rekening pencairan dana ke pabrik (diisi pabrik, dipakai Kainara saat pencairan) */
  rekening?: { bank: string; nomor: string; atasNama: string };
};

/* ---- satu dokumen profiles/{uid} per akun (pemilik dan Admin yang boleh membaca) ---- */
type ProfilDoc = Profil & { uid: string };
const profilStore = makeDataStore<ProfilDoc>({
  cloud: { collection: "profiles", idField: "uid", scope: (s) => (s?.uid ? [["__name__", "==", s.uid]] : null) },
});

export function saveProfil(_role: Role, p: Profil) {
  const uid = readSession()?.uid;
  if (uid) profilStore.write([{ ...p, uid }]);
}

/** Profil akun yang sedang masuk, tanpa hook (untuk menyalin identitas usaha ke data lot). */
export const readProfil = (): Profil | null => (profilStore.ready() ? (profilStore.read()[0] ?? null) : null);

/** undefined = belum dimuat, null = belum pernah disimpan. */
export function useProfil(_role: Role): Profil | null | undefined {
  return useSyncExternalStore(
    profilStore.subscribe,
    () => (profilStore.ready() ? (profilStore.read()[0] ?? null) : undefined),
    () => undefined,
  );
}

/** Semua profil usaha, untuk panel verifikasi Admin. */
const allProfilStore = makeDataStore<ProfilDoc>({
  cloud: { collection: "profiles", idField: "uid", scope: (s) => (s?.role === "admin" ? [] : null) },
});
const NO_PROFILS: ProfilDoc[] = [];
export const useAllProfils = (): ProfilDoc[] => useSyncExternalStore(allProfilStore.subscribe, allProfilStore.read, () => NO_PROFILS);
/** Admin menyimpan status verifikasi sebuah profil (hanya kolom approvedAt, revisionNote, submittedAt yang diterima aturan). */
export function adminSaveProfil(uid: string, p: Profil) {
  allProfilStore.write([{ ...p, uid }, ...allProfilStore.read().filter((d) => d.uid !== uid)]);
}

const digits = (v: string) => v.replace(/[\s.-]/g, "");
/** NIB berisi 13 digit. */
export const nibValid = (v: string) => /^\d{13}$/.test(digits(v));
/** NPWP berisi 15 atau 16 digit (titik dan strip diabaikan). */
export const npwpValid = (v: string) => /^\d{15,16}$/.test(digits(v));
export const phoneValid = (v: string) => /^(\+62|62|0)8\d{7,12}$/.test(v.replace(/[\s-]/g, ""));
export const emailValid = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
/** Nomor rekening: 6 sampai 20 digit. */
export const rekeningValid = (v: string) => /^\d{6,20}$/.test(digits(v));
/** Apakah pabrik berstatus Kawasan Berikat (wajib mengisi nomor izin KB dan kantor pabean). */
export const isKawasanBerikat = (p?: { kawasanBerikat?: boolean; nomorIzinKB?: string }) =>
  p?.kawasanBerikat ?? Boolean(p?.nomorIzinKB?.trim());

/** Isian awal: profil tersimpan, atau data akun. NPWP, nomor izin, kantor pabean, dan rekening tidak pernah diisi bawaan. */
export function initialProfil(a: Account, saved: Profil | null): Profil {
  const base: Profil = {
    person: a.name,
    business: a.business,
    phone: a.whatsapp,
    address: a.address,
    nib: a.nib ?? "",
    docs: [],
    jabatan: a.jabatan,
    email: a.email,
    kota: "",
    provinsi: a.province,
  };
  return saved ? { ...base, ...saved } : base;
}
