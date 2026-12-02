"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Order } from "../../lib/domain/types";
import type { ProductOrder } from "../../lib/domain/commerce";
import { seatsLeft, type Workshop, type WorkshopTicket } from "../../lib/domain/workshop";
import { makeDataStore } from "../../lib/cloud/store";
import { adminSaveProfil, type Profil, useAllProfils } from "../akun/profil";
import { adminSetPengguna, type PenggunaAkun, useAllPengguna } from "../auth/pengguna";
import { notify } from "../notif/store";
import { useProductOrders } from "../produk/store";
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

/** Daftar akun (dokumen users) yang dibaca Admin, untuk menentukan peran tiap profil. */
type UserRow = { id: string; role: string; name: string; email: string; createdAt?: string };
const adminUsers = makeDataStore<UserRow>({
  cloud: { collection: "users", idField: "id", scope: (s) => (s?.role === "admin" ? [] : null) },
});
const NO_USERS: UserRow[] = [];
const useAdminUsers = () => useSyncExternalStore(adminUsers.subscribe, adminUsers.read, () => NO_USERS);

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

/** Ubah status verifikasi UMKM atau pabrik: ditulis ke profilnya dan pemilik akun diberi notifikasi. */
export function setAkunStatus(a: Akun, v: VStatus, note?: string) {
  adminSaveProfil(a.id, { ...a.p, ...profilPatch(v, a.p, new Date().toISOString(), note) });
  const [t, d] = V_NOTIF[v];
  notify(a.id, t, v === "revisi" ? note?.trim() || "Lengkapi data dan bukti usaha lalu kirim ulang." : d, "/profil");
}

export function useAkun(kind: Kind): Akun[] {
  const users = useAdminUsers();
  const profils = useAllProfils();
  return useMemo(
    () =>
      users
        .filter((u) => u.role === kind)
        .map((u): Akun => {
          const doc = profils.find((d) => d.uid === u.id);
          const { uid, ...saved } = doc ?? ({ uid: u.id } as Partial<Profil> & { uid: string });
          void uid;
          return { id: u.id, kind, sample: false, joined: u.createdAt ?? at("2026-11-01"), p: base({ business: u.name, person: u.name, kota: "", email: u.email, ...(saved as Partial<Profil>) }) };
        }),
    [kind, users, profils],
  );
}

export const useAkunById = (kind: Kind, id: string | null) => useAkun(kind).find((a) => a.id === id);

export type Pesanan = { o: Order; sample: boolean };

export function usePesanan(): Pesanan[] {
  const orders = useOrders();
  return useMemo(() => orders.map((o) => ({ o, sample: false })), [orders]);
}

/** Ubah tahap pesanan secara manual; pembeli diberi notifikasi. */
export function setPesananStatus(r: Pesanan, st: Order["status"]) {
  patchOrder(r.o.id, { status: st, ...(st >= 1 && !r.o.paidAt ? { paidAt: new Date().toISOString() } : {}) });
  notify(r.o.buyerId ?? "", "Status pesanan diubah Admin", `Pesanan #${r.o.id} sekarang berstatus "${ORDER_STEPS(r.o.pickup, r.o.price === 0)[st].t}".`, `/pesanan-saya/detail?id=${r.o.id}`);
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
  metode: "Google" | "Email";
  ticketCount: number;
  orderCount: number;
  paidTotal: number;
  tickets: WorkshopTicket[];
  orders: ProductOrder[];
};

const pgStatus = (a: PenggunaAkun): PenggunaStatus =>
  a.suspendedAt ? "ditangguhkan" : a.verifiedAt ? "aktif" : "belum";

const pgMetode = (a: PenggunaAkun): AdminPengguna["metode"] =>
  a.provider === "google" ? "Google" : "Email";

const PAID_TICKET = new Set(["lunas", "dikonfirmasi", "terdaftar"]);
const PAID_ORDER = new Set(["lunas", "dikemas", "dikirim", "diterima", "selesai"]);

/** Ubah status akun Pengguna secara manual (lewat dokumen akunnya, dengan notifikasi). */
export function setPenggunaStatus(u: AdminPengguna, s: PenggunaStatus, reason?: string) {
  adminSetPengguna(u.id, s, reason);
}

export function usePenggunaAdmin(): AdminPengguna[] {
  const realUsers = useAllPengguna();
  const tickets = useTickets();
  const orders = useProductOrders();

  return useMemo(
    () =>
      realUsers.map((akun) => {
        const email = akun.email.toLowerCase();
        const myTickets = tickets.filter((t) => t.userId === akun.id || t.email.toLowerCase() === email);
        const myOrders = orders.filter((o) => o.buyerId === akun.id || o.email.toLowerCase() === email);
        const paidTickets = myTickets.filter((t) => PAID_TICKET.has(t.status)).reduce((n, t) => n + t.amount, 0);
        const paidOrders = myOrders.filter((o) => PAID_ORDER.has(o.status)).reduce((n, o) => n + o.amount, 0);
        return {
          id: akun.id,
          sample: false,
          akun,
          status: pgStatus(akun),
          metode: pgMetode(akun),
          ticketCount: myTickets.filter((t) => t.status !== "dibatalkan").length,
          orderCount: myOrders.filter((o) => o.status !== "dibatalkan").length,
          paidTotal: paidTickets + paidOrders,
          tickets: myTickets,
          orders: myOrders,
        };
      }),
    [realUsers, tickets, orders],
  );
}

export function usePenggunaById(id: string | null): AdminPengguna | undefined {
  return usePenggunaAdmin().find((u) => u.id === id);
}
