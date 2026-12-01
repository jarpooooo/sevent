"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Order } from "../../lib/domain/types";
import type { ProductOrder } from "../../lib/domain/commerce";
import { seatsLeft, type Workshop, type WorkshopTicket } from "../../lib/domain/workshop";
import { makeStore } from "../../lib/local-store";
import { CLOUD } from "../../lib/cloud/config";
import { makeDataStore } from "../../lib/cloud/store";
import { adminSaveProfil, initialProfil, type Profil, saveProfil, useAllProfils, useProfil } from "../akun/profil";
import { adminSetPengguna, DEMO_PENGGUNA, type PenggunaAkun, useAllPengguna } from "../auth/pengguna";
import { notify } from "../notif/store";
import { ACCOUNTS } from "../auth/session";
import { useProductOrders } from "../produk/store";
import { SAMPLES } from "../umkm/pesanan/samples";
import { ORDER_STEPS, patchOrder, useOrders } from "../umkm/pesanan/orders";
import { useTickets } from "../workshop/store";

export type Kind = "umkm" | "pabrik";
/** Status verifikasi akun, dari yang sudah selesai sampai belum dikirim. */
export type VStatus = "ok" | "menunggu" | "revisi" | "belum";

export type Akun = {
  id: string;
  kind: Kind;
  /** true = baris contoh demo (tidak bisa diubah). Akun demo milik browser ini tidak ditandai. */
  sample: boolean;
  joined: string;
  p: Profil;
};

export const V_LABEL: Record<VStatus, string> = { ok: "Terverifikasi", menunggu: "Menunggu cek admin", revisi: "Perlu revisi", belum: "Belum dikirim" };
export const V_TONE: Record<VStatus, "ok" | "wait" | "idle"> = { ok: "ok", menunggu: "wait", revisi: "wait", belum: "idle" };
export const V_OPTIONS = (["ok", "menunggu", "revisi", "belum"] as VStatus[]).map((v) => ({ v, t: V_LABEL[v] }));

/**
 * Perubahan manual Admin pada baris contoh demo (akun, pengguna, pesanan). Baris contoh tidak punya penyimpanan sendiri,
 * jadi keputusan Admin dicatat di sini dan ditumpangkan ke datanya. Akun nyata milik browser ini diubah langsung di storenya.
 */
type Ov = { key: string; val: string; note?: string; at: string };
const OV_EMPTY: Ov[] = [];
const ovStore = makeStore<Ov>("kn-admin-ov-v1", OV_EMPTY);
const setOv = (key: string, val: string, note?: string) =>
  ovStore.write([...ovStore.read().filter((o) => o.key !== key), { key, val, note, at: new Date().toISOString() }]);
const useOverrides = () => useSyncExternalStore(ovStore.subscribe, ovStore.read, () => OV_EMPTY);

/** Mode Firebase: daftar akun (dokumen users) yang dibaca Admin, untuk menentukan peran tiap profil. */
type UserRow = { id: string; role: string; name: string; email: string; createdAt?: string };
const adminUsers = makeDataStore<UserRow>({
  local: { key: "kn-admin-users-unused", seed: [] },
  cloud: { collection: "users", idField: "id", scope: (s) => (s?.role === "admin" ? [] : null) },
});
const NO_USERS: UserRow[] = [];
const noSub = () => () => undefined;
const useAdminUsers = () => useSyncExternalStore(CLOUD ? adminUsers.subscribe : noSub, CLOUD ? adminUsers.read : () => NO_USERS, () => NO_USERS);

export const vstatus = (p: Profil): VStatus => (p.approvedAt ? "ok" : p.submittedAt ? "menunggu" : p.revisionNote ? "revisi" : "belum");

const at = (d: string) => `${d}T08:00:00.000Z`;
const base = (o: Partial<Profil> & Pick<Profil, "business" | "person" | "kota">): Profil => ({
  phone: "0812 xxxx xxxx",
  address: `${o.kota}, DI Yogyakarta`,
  nib: "",
  docs: [],
  provinsi: "DI Yogyakarta",
  email: "contoh@demo.id",
  ...o,
});
const ok = (d: string) => ({ submittedAt: at(d), approvedAt: at(d) });

/** Baris contoh demo supaya tabel, cari, dan filter terlihat berguna. Bukan data asli. */
const SAMPLE_UMKM: Akun[] = [
  { id: "u-kriya-b", kind: "umkm", sample: true, joined: at("2026-11-02"), p: base({ business: "Kriya B", person: "Dewi Lestari", kota: "Sleman", needs: { fabric: "denim", minSize: "20 cm", monthlyKg: "60", budget: "" }, docs: ["foto-produksi.jpg"], ...ok("2026-11-03") }) },
  { id: "u-tas-jogja", kind: "umkm", sample: true, joined: at("2026-11-08"), p: base({ business: "Tas Jogja Kreasi", person: "Rizki Pratama", kota: "Kota Yogyakarta", nib: "1234567890124", needs: { fabric: "kanvas, katun", minSize: "", monthlyKg: "35", budget: "700000" }, ...ok("2026-11-09") }) },
  { id: "u-konveksi-mandiri", kind: "umkm", sample: true, joined: at("2026-11-15"), p: base({ business: "Konveksi Mandiri", person: "Agus Salim", kota: "Bantul", needs: { fabric: "katun polos", minSize: "", monthlyKg: "120", budget: "" }, docs: ["katalog.pdf", "foto-mesin.jpg"], submittedAt: at("2026-11-26") }) },
  { id: "u-rumah-perca", kind: "umkm", sample: true, joined: at("2026-11-18"), p: base({ business: "Rumah Perca", person: "Siti Aminah", kota: "Kulon Progo", needs: { fabric: "perca campur", minSize: "", monthlyKg: "15", budget: "" }, docs: ["akun-instagram.png"], revisionNote: "Tambahkan foto tempat produksi." }) },
  { id: "u-batik-gk", kind: "umkm", sample: true, joined: at("2026-11-22"), p: base({ business: "Batik Gunungkidul", person: "Maria Ulfa", kota: "Gunungkidul", needs: { fabric: "katun primisima", minSize: "", monthlyKg: "40", budget: "" }, docs: ["nib.pdf"], submittedAt: at("2026-11-27") }) },
];

const KOSONG_PABRIK = { sektor: "" as const, kawasanBerikat: false, jenisSisa: "", nomorIzinKB: "", kantorPabean: "", picNama: "", picTelepon: "", jamAmbil: "" };
const SAMPLE_PABRIK: Akun[] = [
  { id: "f-garmen-kota", kind: "pabrik", sample: true, joined: at("2026-10-28"), p: base({ business: "PT Garmen Kota Contoh", person: "Hendra Wijaya", kota: "Kota Yogyakarta", jabatan: "Manajer produksi", nib: "9876543210001", pabrik: { ...KOSONG_PABRIK, sektor: "hilir", kawasanBerikat: true, jenisSisa: "perca cutting denim", nomorIzinKB: "CONTOH-KB-02", kantorPabean: "KPPBC contoh", picNama: "Joko", picTelepon: "0813 xxxx xxxx", jamAmbil: "Senin sampai Jumat, 08.00 sampai 15.00" }, ...ok("2026-10-30") }) },
  { id: "f-kain-sleman", kind: "pabrik", sample: true, joined: at("2026-11-10"), p: base({ business: "CV Kain Sleman Contoh", person: "Lina Marlina", kota: "Sleman", jabatan: "Direktur", nib: "9876543210002", pabrik: { ...KOSONG_PABRIK, sektor: "antara", kawasanBerikat: false, jenisSisa: "sisa gulungan katun" }, submittedAt: at("2026-11-25") }) },
  { id: "f-perca-bantul", kind: "pabrik", sample: true, joined: at("2026-11-20"), p: base({ business: "Pabrik Perca Bantul Contoh", person: "Yoga Saputra", kota: "Bantul", jabatan: "Kepala gudang", pabrik: { ...KOSONG_PABRIK, sektor: "hilir", kawasanBerikat: true }, revisionNote: "Lengkapi NIB 13 digit serta nomor izin KB dan kantor pabean (wajib untuk pabrik Kawasan Berikat)." }) },
];

/** Bidang profil yang menentukan status verifikasi, untuk status yang dipilih Admin. */
function profilPatch(v: VStatus, p: Profil, n: string, note?: string): Pick<Profil, "submittedAt" | "approvedAt" | "revisionNote" | "perubahan"> {
  // memutuskan status berarti perubahan data sudah diperiksa: catatan perubahan dihapus
  if (v === "ok") return { submittedAt: p.submittedAt ?? n, approvedAt: n, revisionNote: undefined, perubahan: undefined };
  if (v === "menunggu") return { submittedAt: n, approvedAt: undefined, revisionNote: undefined, perubahan: p.perubahan };
  if (v === "revisi") return { submittedAt: undefined, approvedAt: undefined, revisionNote: note?.trim() || "Lengkapi data dan bukti usaha lalu kirim ulang.", perubahan: undefined };
  return { submittedAt: undefined, approvedAt: undefined, revisionNote: undefined, perubahan: undefined };
}

const V_NOTIF: Record<VStatus, [string, string]> = {
  ok: ["Usahamu diverifikasi", "Admin menyetujui verifikasi usahamu. Akun bisa bertransaksi."],
  menunggu: ["Verifikasi sedang diperiksa", "Admin menandai data usahamu sedang diperiksa."],
  revisi: ["Verifikasi perlu revisi", ""],
  belum: ["Status verifikasi direset", "Admin mengembalikan verifikasi ke belum dikirim. Lengkapi data lalu kirim ulang."],
};

/** Ubah status verifikasi UMKM atau pabrik secara manual. Akun demo milik browser ini disimpan di profilnya dan diberi notifikasi. */
export function setAkunStatus(a: Akun, v: VStatus, note?: string) {
  if (CLOUD) {
    adminSaveProfil(a.id, { ...a.p, ...profilPatch(v, a.p, new Date().toISOString(), note) });
    const [t, d] = V_NOTIF[v];
    notify(a.id, t, v === "revisi" ? note?.trim() || "Lengkapi data dan bukti usaha lalu kirim ulang." : d, "/profil");
    return;
  }
  if (a.sample) return setOv(`akun:${a.kind}:${a.id}`, v, note);
  saveProfil(a.kind, { ...a.p, ...profilPatch(v, a.p, new Date().toISOString(), note) });
  const [t, d] = V_NOTIF[v];
  notify(a.kind === "umkm" ? "umkm-demo" : "pabrik", t, v === "revisi" ? note?.trim() || "Lengkapi data dan bukti usaha lalu kirim ulang." : d, "/profil");
}

/** Akun demo milik browser ini (profil tersimpan, atau data bawaan akun demo bila belum disimpan). */
function real(kind: Kind, saved: Profil | null | undefined): Akun | null {
  if (saved === undefined) return null;
  return { id: `${kind}-demo`, kind, sample: false, joined: saved?.submittedAt ?? at("2026-11-01"), p: initialProfil(ACCOUNTS[kind], saved) };
}

export function useAkun(kind: Kind): Akun[] {
  const saved = useProfil(kind);
  const ovs = useOverrides();
  const users = useAdminUsers();
  const profils = useAllProfils();
  return useMemo(() => {
    if (CLOUD) {
      return users
        .filter((u) => u.role === kind)
        .map((u): Akun => {
          const doc = profils.find((d) => d.uid === u.id);
          const { uid, ...saved } = doc ?? ({ uid: u.id } as Partial<Profil> & { uid: string });
          void uid;
          return { id: u.id, kind, sample: false, joined: u.createdAt ?? at("2026-11-01"), p: base({ business: u.name, person: u.name, kota: "", email: u.email, ...(saved as Partial<Profil>) }) };
        });
    }
    const r = real(kind, saved);
    const samples = (kind === "umkm" ? SAMPLE_UMKM : SAMPLE_PABRIK).map((a) => {
      const o = ovs.find((x) => x.key === `akun:${kind}:${a.id}`);
      return o ? { ...a, p: { ...a.p, ...profilPatch(o.val as VStatus, a.p, o.at, o.note) } } : a;
    });
    return [...(r ? [r] : []), ...samples];
  }, [kind, saved, ovs, users, profils]);
}

export const useAkunById = (kind: Kind, id: string | null) => useAkun(kind).find((a) => a.id === id);

export type Pesanan = { o: Order; sample: boolean };

export function usePesanan(): Pesanan[] {
  const orders = useOrders();
  const ovs = useOverrides();
  return useMemo(
    () => [
      ...orders.map((o) => ({ o, sample: false })),
      ...(CLOUD ? [] : SAMPLES).map((r) => {
        const v = ovs.find((x) => x.key === `psn:${r.o.id}`);
        return { o: v ? { ...r.o, status: Number(v.val) as Order["status"] } : r.o, sample: true };
      }),
    ],
    [orders, ovs],
  );
}

/** Ubah tahap pesanan secara manual. Pesanan demo milik browser ini diubah di storenya (dan UMKM diberi tahu); pesanan contoh dicatat sebagai override. */
export function setPesananStatus(r: Pesanan, st: Order["status"]) {
  if (r.sample) return setOv(`psn:${r.o.id}`, String(st));
  patchOrder(r.o.id, { status: st, ...(st >= 1 && !r.o.paidAt ? { paidAt: new Date().toISOString() } : {}) });
  notify(r.o.buyerId ?? "umkm-demo", "Status pesanan diubah Admin", `Pesanan #${r.o.id} sekarang berstatus "${ORDER_STEPS(r.o.pickup, r.o.price === 0)[st].t}".`, `/pesanan-saya/detail?id=${r.o.id}`);
}

export const kotaOf = (p: Profil) => p.kota || p.address.split(",").pop()?.trim() || "-";
export const tgl = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

/* ───────── Pengguna (Masyarakat Umum) untuk Panel Admin ───────── */

export type PenggunaStatus = "aktif" | "belum" | "ditangguhkan";
export const PG_LABEL: Record<PenggunaStatus, string> = {
  aktif: "Terverifikasi",
  belum: "Belum verifikasi",
  ditangguhkan: "Ditangguhkan",
};
export const PG_TONE: Record<PenggunaStatus, "ok" | "wait" | "idle"> = {
  aktif: "ok",
  belum: "wait",
  ditangguhkan: "wait",
};
export const PG_OPTIONS = (["aktif", "belum", "ditangguhkan"] as PenggunaStatus[]).map((v) => ({ v, t: PG_LABEL[v] }));

/**
 * Tahap workshop, setara tahap pesanan: Dibuka (menerima pendaftar), Penuh (kuota habis), Ditutup (pendaftaran ditutup, acara belum lewat),
 * Selesai (tanggal acara sudah lewat). `today` = YYYY-MM-DD.
 */
export type WsTahap = "buka" | "penuh" | "tutup" | "lewat";
export const WS_TAHAP: { v: WsTahap; t: string }[] = [
  { v: "buka", t: "Dibuka" },
  { v: "penuh", t: "Penuh" },
  { v: "tutup", t: "Ditutup" },
  { v: "lewat", t: "Selesai" },
];
export function workshopTahap(w: Workshop, tickets: WorkshopTicket[], today: string): WsTahap {
  if (today && w.date < today) return "lewat";
  if (w.status === "tutup") return "tutup";
  return seatsLeft(w, tickets) <= 0 ? "penuh" : "buka";
}

export const WS_OPTIONS = [
  { v: "buka", t: "Pendaftaran buka" },
  { v: "tutup", t: "Pendaftaran tutup" },
];

export type AdminPengguna = {
  id: string;
  sample: boolean;
  akun: PenggunaAkun;
  status: PenggunaStatus;
  metode: "Google" | "Email" | "Demo";
  ticketCount: number;
  orderCount: number;
  paidTotal: number;
  tickets: WorkshopTicket[];
  orders: ProductOrder[];
};

const SAMPLE_PENGGUNA: PenggunaAkun[] = [
  { id: "demo-rina", name: "Rina Contoh", email: "rina@contoh.id", hash: "", provider: "google", createdAt: at("2026-11-05"), verifiedAt: at("2026-11-05") },
  { id: "demo-dimas", name: "Dimas Contoh", email: "dimas@contoh.id", hash: "", provider: "email", createdAt: at("2026-11-11"), verifiedAt: at("2026-11-11") },
  { id: "demo-ayu", name: "Ayu Contoh", email: "ayu@contoh.id", hash: "", provider: "google", createdAt: at("2026-11-19"), verifiedAt: at("2026-11-19") },
  { id: "demo-budi", name: "Budi Santoso", email: "budi@contoh.id", hash: "", provider: "email", createdAt: at("2026-11-26") },
];

const pgStatus = (a: PenggunaAkun): PenggunaStatus =>
  a.suspendedAt ? "ditangguhkan" : a.verifiedAt ? "aktif" : "belum";

const pgMetode = (a: PenggunaAkun): AdminPengguna["metode"] =>
  a.provider === "google" ? "Google" : a.email === DEMO_PENGGUNA.email ? "Demo" : "Email";

const PAID_TICKET = new Set(["lunas", "dikonfirmasi", "terdaftar"]);
const PAID_ORDER = new Set(["lunas", "dikemas", "dikirim", "diterima", "selesai"]);

/** Ubah status akun Pengguna secara manual. Akun nyata lewat store akunnya (dengan notifikasi); baris contoh dicatat sebagai override. */
export function setPenggunaStatus(u: AdminPengguna, s: PenggunaStatus, reason?: string) {
  if (u.sample) return setOv(`pg:${u.id}`, s, reason);
  adminSetPengguna(u.id, s, reason);
}

export function usePenggunaAdmin(): AdminPengguna[] {
  const ovs = useOverrides();
  const realUsers = useAllPengguna();
  const tickets = useTickets();
  const orders = useProductOrders();

  return useMemo(() => {
    const seen = new Set(realUsers.map((u) => u.email.toLowerCase()));
    const combined: { akun: PenggunaAkun; sample: boolean }[] = [
      ...realUsers.map((akun) => ({ akun, sample: false })),
      ...(CLOUD ? [] : SAMPLE_PENGGUNA).filter((s) => !seen.has(s.email.toLowerCase())).map((akun) => ({ akun, sample: true })),
    ];

    return combined.map(({ akun: base, sample }) => {
      const o = sample ? ovs.find((x) => x.key === `pg:${base.id}`) : undefined;
      const akun: PenggunaAkun = o
        ? {
            ...base,
            verifiedAt: o.val === "belum" ? undefined : (base.verifiedAt ?? o.at),
            suspendedAt: o.val === "ditangguhkan" ? o.at : undefined,
            suspendReason: o.val === "ditangguhkan" ? o.note?.trim() || "Aktivitas akun sedang ditinjau oleh Admin Kainara." : undefined,
          }
        : base;
      const email = akun.email.toLowerCase();
      const myTickets = tickets.filter((t) => t.userId === akun.id || t.email.toLowerCase() === email);
      const myOrders = orders.filter((o) => o.buyerId === akun.id || o.email.toLowerCase() === email);
      const paidTickets = myTickets.filter((t) => PAID_TICKET.has(t.status)).reduce((n, t) => n + t.amount, 0);
      const paidOrders = myOrders.filter((o) => PAID_ORDER.has(o.status)).reduce((n, o) => n + o.amount, 0);
      return {
        id: akun.id,
        sample,
        akun,
        status: pgStatus(akun),
        metode: pgMetode(akun),
        ticketCount: myTickets.filter((t) => t.status !== "dibatalkan").length,
        orderCount: myOrders.filter((o) => o.status !== "dibatalkan").length,
        paidTotal: paidTickets + paidOrders,
        tickets: myTickets,
        orders: myOrders,
      };
    });
  }, [realUsers, tickets, orders, ovs]);
}

export function usePenggunaById(id: string | null): AdminPengguna | undefined {
  return usePenggunaAdmin().find((u) => u.id === id);
}
