"use client";

import { useSyncExternalStore } from "react";
import { CLOUD } from "../../lib/cloud/config";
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
 * Data profil yang diisi pengguna. Disimpan di browser (demo tanpa server); berkas hanya dicatat namanya.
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
  /** rekening pencairan dana ke pabrik (diisi pabrik, dipakai PJP saat settlement) */
  rekening?: { bank: string; nomor: string; atasNama: string };
};

/* ---- mode Firebase: satu dokumen profiles/{uid} per akun (pemilik dan Admin yang boleh membaca) ---- */
type ProfilDoc = Profil & { uid: string };
const profilStore = makeDataStore<ProfilDoc>({
  local: { key: "kn-profil-cloud-unused", seed: [] },
  cloud: { collection: "profiles", idField: "uid", scope: (s) => (s?.uid ? [["__name__", "==", s.uid]] : null) },
});

const key = (r: Role) => `kn-profil-v1-${r}`;
const subs = new Set<() => void>();
const cache = new Map<string, { raw: string | null; val: Profil | null }>();

export function readProfil(role: Role): Profil | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(key(role));
  const c = cache.get(role);
  if (c && c.raw === raw) return c.val;
  let val: Profil | null = null;
  try {
    val = raw ? (JSON.parse(raw) as Profil) : null;
  } catch {
    val = null;
  }
  cache.set(role, { raw, val });
  return val;
}

export function saveProfil(role: Role, p: Profil) {
  if (CLOUD) {
    const uid = readSession()?.uid;
    if (uid) profilStore.write([{ ...p, uid }]);
    return;
  }
  window.localStorage.setItem(key(role), JSON.stringify(p));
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

/** undefined = belum hidrasi, null = belum pernah disimpan. */
export function useProfil(role: Role): Profil | null | undefined {
  const local = useSyncExternalStore(
    subscribe,
    () => readProfil(role),
    () => undefined,
  );
  const cloud = useSyncExternalStore(
    CLOUD ? profilStore.subscribe : noSubscribe,
    () => (CLOUD ? (profilStore.ready() ? (profilStore.read()[0] ?? null) : undefined) : undefined),
    () => undefined,
  );
  return CLOUD ? cloud : local;
}

const noSubscribe = () => () => undefined;

/** Admin (mode Firebase): semua profil usaha, untuk panel verifikasi. */
const allProfilStore = makeDataStore<ProfilDoc>({
  local: { key: "kn-profil-cloud-unused2", seed: [] },
  cloud: { collection: "profiles", idField: "uid", scope: (s) => (s?.role === "admin" ? [] : null) },
});
const NO_PROFILS: ProfilDoc[] = [];
export const useAllProfils = (): ProfilDoc[] =>
  useSyncExternalStore(CLOUD ? allProfilStore.subscribe : noSubscribe, CLOUD ? allProfilStore.read : () => NO_PROFILS, () => NO_PROFILS);
/** Admin menyimpan status verifikasi sebuah profil (hanya kolom approvedAt, revisionNote, submittedAt yang diterima aturan). */
export function adminSaveProfil(uid: string, p: Profil) {
  if (!CLOUD) return;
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
/**
 * Isi contoh untuk akun demo, supaya isian turunan (prefill, dokumen) bisa dicoba tanpa mengetik dulu.
 * Semua nilai ini rekaan: nomor izin, NPWP, dan rekening hanya contoh, bukan data nyata.
 */
function demoExtra(a: Account): Partial<Profil> {
  if (a.provider !== "demo") return {};
  if (a.role === "pabrik") {
    return {
      npwp: "000000000000000",
      pabrik: {
        sektor: "hilir",
        kawasanBerikat: true,
        jenisSisa: "perca cutting denim",
        nomorIzinKB: "CONTOH-KB-01",
        kantorPabean: "KPPBC contoh Yogyakarta",
        picNama: "Joko Susilo",
        picTelepon: "0813 9876 0001",
        jamAmbil: "Senin sampai Jumat, 08.00 sampai 15.00",
        eximNama: "Rina Kusuma",
        eximJabatan: "Staf EXIM",
      },
      rekening: { bank: "Bank contoh", nomor: "1234567890", atasNama: "CV Contoh Tekstil" },
    };
  }
  if (a.role === "umkm") {
    return {
      usaha: { jenis: "Konveksi rumahan", produk: "Tas dan aksesori", lamaTahun: "4", pekerja: "3", akun: "@sarijahit" },
      needs: { fabric: "denim, katun polos", minSize: "20 cm", monthlyKg: "40", budget: "500000" },
    };
  }
  return {};
}

export function initialProfil(a: Account, saved: Profil | null): Profil {
  const demo = a.provider === "demo";
  const base: Profil = {
    person: a.name,
    business: a.business,
    phone: a.whatsapp,
    address: a.address,
    nib: a.nib ?? "",
    docs: [],
    jabatan: a.jabatan,
    email: a.email,
    kota: demo ? (a.address.split(",").pop()?.trim() ?? "") : "",
    provinsi: a.province,
    ...demoExtra(a),
  };
  return saved ? { ...base, ...saved } : base;
}
