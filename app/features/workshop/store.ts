"use client";

import { useSyncExternalStore } from "react";
import { dokUrl } from "../dokumen/links";
import { isVerified } from "../auth/pengguna";
import { readSession } from "../auth/session";
import { notify } from "../notif/store";
import { vaNumber } from "../../lib/domain/commerce";
import { commitBatch, makeDataStore, plain } from "../../lib/cloud/store";
import { isExpired, PAY_WINDOW_MS } from "../../lib/domain/commerce";
import { rupiah } from "../../lib/format";
import {
  bookingBlock,
  BLOCK_LABEL,
  ticketCode,
  type TicketStatus,
  type Workshop,
  workshopErrors,
  type WorkshopTicket,
} from "../../lib/domain/workshop";

/** Pemilik workshop untuk akun UMKM demo (tidak punya uid Firebase). */
export const DEMO_OWNER = "umkm-demo";

/** Waktu build (next.config env). Tanpa nilai itu (mis. uji), jatuh ke saat modul dimuat. */
const BUILD_TIME = Number(process.env.BUILD_TIME) || Date.now();

const dayFrom = (base: number, offset: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const todayISO = () => dayFrom(Date.now(), 0);
const BUILD_TODAY = dayFrom(BUILD_TIME, 0);
const noSubscribe = () => () => {};
/**
 * Hari ini: tanggal build selama render statis dan hidrasi (supaya HTML cocok), lalu tanggal sebenarnya.
 * Pakai ini, bukan todayISO(), di komponen yang dirender ke HTML statis.
 */
export const useToday = () => useSyncExternalStore(noSubscribe, todayISO, () => BUILD_TODAY);

// Mode Firebase: workshop dibaca publik; tiket hanya oleh pembelinya, UMKM penyelenggara, dan Admin.
const ws = makeDataStore<Workshop>({
  // Hemat kuota baca: UMKM hanya membaca workshop miliknya; Pengguna, tamu, dan Admin membaca semuanya
  cloud: { collection: "workshops", idField: "id", scope: (s) => (s?.role === "umkm" && s.uid ? [["ownerId", "==", s.uid]] : []) },
});
const tk = makeDataStore<WorkshopTicket>({
  cloud: {
    collection: "workshop_tickets",
    idField: "code",
    scope: (s) => (!s?.uid ? null : s.role === "admin" ? [] : s.role === "umkm" ? [["ownerId", "==", s.uid]] : [["userId", "==", s.uid]]),
  },
});
const EMPTY_WS: Workshop[] = [];
const EMPTY_TK: WorkshopTicket[] = [];
const wsToBatch = (w: Workshop) => {
  const { id, ...rest } = w;
  return { col: "workshops", id, data: rest as Record<string, unknown> };
};
const tkToBatch = (t: WorkshopTicket) => {
  const { code, ...rest } = t;
  return { col: "workshop_tickets", id: code, data: rest as Record<string, unknown> };
};

// Snapshot server = data contoh bertanggal build: daftar ikut dirender ke HTML statis (LCP tidak menunggu JS),
// lalu setelah hidrasi diganti data browser (localStorage) atau contoh bertanggal hari ini.
export const useWorkshops = () => useSyncExternalStore(ws.subscribe, ws.read, () => EMPTY_WS);
// Hanya tiket yang masih menunggu bayar milik sesi ini (Pengguna: tiketnya, UMKM: tiket di workshopnya). Dipakai pembatalan otomatis.
const tkPending = makeDataStore<WorkshopTicket>({
  cloud: {
    collection: "workshop_tickets",
    idField: "code",
    scope: (s) =>
      !s?.uid ? null : s.role === "pengguna" ? [["userId", "==", s.uid], ["status", "==", "menunggu"]] : s.role === "umkm" ? [["ownerId", "==", s.uid], ["status", "==", "menunggu"]] : null,
  },
});
/** Daftar tiket kosong yang identitasnya tetap, untuk kartu workshop (kursi tersisa sudah ada di workshop.sold). */
export const NO_TICKETS: WorkshopTicket[] = EMPTY_TK;
export const usePendingTickets = () => useSyncExternalStore(tkPending.subscribe, tkPending.read, () => EMPTY_TK);

/** Baca satu dokumen workshop dari Firestore (1 baca). */
async function readWorkshopDoc(id: string): Promise<Workshop | undefined> {
  const [fs, { firestore }] = await Promise.all([import("firebase/firestore"), import("../../lib/firebase")]);
  const snap = await fs.getDoc(fs.doc(firestore(), "workshops", id)).catch(() => null);
  return snap?.exists() ? ({ ...(plain(snap.data()) as object), id } as Workshop) : undefined;
}

export const useTickets = () => useSyncExternalStore(tk.subscribe, tk.read, () => EMPTY_TK);
/** false selama render server dan hidrasi: halaman menunggu sebelum menyimpulkan "tidak ditemukan". */
export const useHydrated = () => useSyncExternalStore(ws.subscribe, () => true, () => false);

/** Pemilik workshop untuk sesi sekarang: uid UMKM Google, atau pemilik demo. Null bila bukan UMKM. */
export function currentOwner(): string | null {
  const s = readSession();
  if (s?.role !== "umkm") return null;
  return s.uid ?? DEMO_OWNER;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type WorkshopInput = Omit<Workshop, "id" | "ownerId" | "organizer" | "createdAt">;

export function saveWorkshop(input: WorkshopInput, organizer: string, id?: string): Result<Workshop> {
  const owner = currentOwner();
  if (!owner) return { ok: false, error: "Hanya akun UMKM yang bisa mengelola workshop." };
  const errs = workshopErrors(input);
  const first = Object.values(errs)[0];
  if (first) return { ok: false, error: first };
  const list = ws.read();
  if (id) {
    const old = list.find((w) => w.id === id);
    if (!old || old.ownerId !== owner) return { ok: false, error: "Workshop ini bukan milikmu." };
    const sold = tk.read().filter((t) => t.workshopId === id && t.status !== "dibatalkan").length;
    if (input.quota < sold) return { ok: false, error: `Kuota tidak boleh di bawah ${sold} tiket yang sudah terjual.` };
    const next = { ...old, ...input, organizer };
    ws.write(list.map((w) => (w.id === id ? next : w)));
    return { ok: true, value: next };
  }
  const w: Workshop = {
    ...input,
    id: `ws-${Date.now().toString(36)}`,
    ownerId: owner,
    organizer,
    createdAt: new Date().toISOString(),
    sold: 0,
  };
  ws.write([w, ...list]);
  return { ok: true, value: w };
}

export function setWorkshopStatus(id: string, status: Workshop["status"]): Result<null> {
  const owner = currentOwner();
  const w = ws.read().find((x) => x.id === id);
  if (!owner || !w || w.ownerId !== owner) return { ok: false, error: "Workshop ini bukan milikmu." };
  ws.write(ws.read().map((x) => (x.id === id ? { ...x, status } : x)));
  return { ok: true, value: null };
}

/** Tindakan Admin: buka atau tutup pendaftaran workshop siapa pun, lalu beri tahu penyelenggaranya. */
export function adminSetWorkshopStatus(id: string, status: Workshop["status"]) {
  const w = ws.read().find((x) => x.id === id);
  if (!w || w.status === status) return;
  ws.write(ws.read().map((x) => (x.id === id ? { ...x, status } : x)));
  notify(
    w.ownerId,
    status === "buka" ? "Workshop dibuka Admin" : "Workshop ditutup Admin",
    status === "buka" ? `Pendaftaran ${w.title} dibuka kembali.` : `Pendaftaran ${w.title} ditutup. Peserta yang sudah terdaftar tetap tercatat.`,
    "/kelola-workshop",
  );
}

/** Hapus workshop. Tiket aktif ikut dibatalkan supaya receipt peserta tidak menggantung. */
export function deleteWorkshop(id: string): Result<null> {
  const owner = currentOwner();
  const w = ws.read().find((x) => x.id === id);
  if (!owner || !w || w.ownerId !== owner) return { ok: false, error: "Workshop ini bukan milikmu." };
  const before = tk.read();
  const cancelled = before.map((t) => (t.workshopId === id && t.status !== "dibatalkan" ? { ...t, status: "dibatalkan" as TicketStatus } : t));
  const changed = cancelled.filter((t, i) => t !== before[i]);
  ws.local(ws.read().filter((x) => x.id !== id));
  tk.local(cancelled);
  commitBatch([...changed.map((t) => tkToBatch(t)), { col: "workshops", id, data: null }]);
  return { ok: true, value: null };
}

/**
 * Beli tiket. Semua syarat dibaca ulang dari sesi dan data tersimpan: Pengguna terverifikasi,
 * workshop buka, belum lewat, kuota tersisa, dan belum punya tiket aktif di workshop yang sama.
 * Workshop berbayar: tiket "menunggu" dengan virtual account (kursi ditahan) sampai `payTicket`.
 * Workshop gratis: langsung "terdaftar".
 */
export function bookTicket(workshopId: string, note: string): Result<WorkshopTicket> {
  const s = readSession();
  const w = ws.read().find((x) => x.id === workshopId);
  if (!w) return { ok: false, error: "Workshop tidak ditemukan." };
  const tickets = tk.read();
  const user = s ? { id: s.uid ?? "", role: s.role, verified: s.role === "pengguna" && isVerified(s.uid) } : null;
  const block = bookingBlock(w, tickets, user, todayISO());
  if (block) return { ok: false, error: BLOCK_LABEL[block] };
  const now = new Date();
  const free = w.price === 0;
  const t: WorkshopTicket = {
    code: ticketCode(now, new Set(tickets.map((x) => x.code))),
    workshopId,
    userId: s!.uid!,
    ownerId: w.ownerId,
    name: s!.name ?? "",
    email: s!.email ?? "",
    qty: 1,
    amount: w.price,
    note: note.trim().slice(0, 300),
    status: free ? "terdaftar" : "menunggu",
    createdAt: now.toISOString(),
    ...(free ? { paidAt: now.toISOString() } : { va: vaNumber(), expiresMs: now.getTime() + PAY_WINDOW_MS }),
  };
  // tiket dan penghitung kursi ditulis dalam satu batch: aturan Firestore menolak bila kursi tidak bertambah satu
  const nw = { ...w, sold: (w.sold ?? 0) + 1 };
  tk.local([t, ...tickets]);
  ws.local(ws.read().map((x) => (x.id === w.id ? nw : x)));
  commitBatch([tkToBatch(t), wsToBatch(nw)]);
  if (free) {
    notify(t.userId, "Pendaftaran berhasil", `Tiket ${t.code} untuk ${w.title} sudah terbit.`, dokUrl("tiket-workshop", t.code));
    notify(w.ownerId, "Peserta baru", `${t.name} mendaftar ${w.title} (gratis).`, `/kelola-workshop/peserta?id=${w.id}`);
  }
  return { ok: true, value: t };
}

/**
 * Simulasi notifikasi PJP: pembayaran tiket ke virtual account diterima. Hanya pemilik tiket, hanya dari "menunggu".
 * Tiket terbit (lunas), nota tersedia, dan pembeli serta UMKM penyelenggara menerima notifikasi.
 */
export function payTicket(code: string): Result<WorkshopTicket> {
  const s = readSession();
  const t = tk.read().find((x) => x.code === code);
  if (!t || !s || t.userId !== s.uid) return { ok: false, error: "Tiket tidak ditemukan." };
  if (t.status !== "menunggu") return { ok: false, error: "Tiket ini tidak menunggu pembayaran." };
  if (isExpired(t)) {
    expireTickets();
    return { ok: false, error: "Waktu pembayaran 15 menit habis, tiket dibatalkan. Beli tiket lagi." };
  }
  const w = ws.read().find((x) => x.id === t.workshopId);
  const next: WorkshopTicket = { ...t, status: "lunas", paidAt: new Date().toISOString() };
  tk.write(tk.read().map((x) => (x.code === code ? next : x)));
  notify(t.userId, "Pembayaran berhasil", `${rupiah(t.amount)} untuk ${w?.title ?? "workshop"}. Tiket ${t.code} sudah terbit.`, dokUrl("nota-workshop", t.code));
  if (w) notify(w.ownerId, "Pembayaran tiket masuk", `${t.name} membayar ${rupiah(t.amount)} untuk ${w.title}.`, `/pendapatan/detail?jenis=workshop&id=${t.code}`);
  return { ok: true, value: next };
}

/** Peserta membatalkan tiketnya sendiri (kuota kembali). Tiket yang sudah dikonfirmasi hadir tidak bisa dibatalkan. */
export function cancelTicket(code: string): Result<null> {
  const s = readSession();
  const t = tk.read().find((x) => x.code === code);
  if (!t || !s || t.userId !== s.uid) return { ok: false, error: "Tiket tidak ditemukan." };
  if (t.status === "dikonfirmasi" || t.status === "dibatalkan") return { ok: false, error: "Tiket ini tidak bisa dibatalkan." };
  // shortcut: tiket lunas yang dibatalkan dianggap dikembalikan dananya oleh PJP; belum ada alur refund sungguhan
  const cancelled: WorkshopTicket = { ...t, status: "dibatalkan" };
  const w = ws.read().find((x) => x.id === t.workshopId);
  if (w) {
    const nw = { ...w, sold: Math.max(0, (w.sold ?? 1) - 1) };
    tk.local(tk.read().map((x) => (x.code === code ? cancelled : x)));
    ws.local(ws.read().map((x) => (x.id === w.id ? nw : x)));
    commitBatch([tkToBatch(cancelled), wsToBatch(nw)]);
  } else tk.write(tk.read().map((x) => (x.code === code ? cancelled : x)));
  if (w) notify(w.ownerId, "Tiket dibatalkan", `${t.name} membatalkan tiket ${w.title}. Kursi kembali tersedia.`, `/kelola-workshop/peserta?id=${w.id}`);
  return { ok: true, value: null };
}

/**
 * Batalkan tiket berbayar yang menunggu bayar dan sudah lewat 15 menit, lalu kembalikan kursinya. Dijalankan oleh pembeli,
 * atau UMKM penyelenggara, saat halaman terbuka (tanpa server). Aturan Firestore menolak pembatalan sebelum batas waktu.
 */
export async function expireTickets(): Promise<number> {
  const s = readSession();
  if (!s?.uid) return 0;
  // hanya tiket yang masih menunggu bayar milik sesi ini (bukan seluruh riwayat tiket)
  const stale = tkPending.read().filter((t) => isExpired(t));
  for (const t of stale) {
    tkPending.local(tkPending.read().filter((x) => x.code !== t.code)); // jangan diproses dua kali
    // kursi harus kembali dalam satu batch dengan tiketnya, jadi dokumen workshop dibutuhkan (dari daftar, atau dibaca 1 kali)
    const w = ws.read().find((x) => x.id === t.workshopId) ?? (await readWorkshopDoc(t.workshopId));
    if (!w) continue;
    const cancelled: WorkshopTicket = { ...t, status: "dibatalkan" };
    const nw = { ...w, sold: Math.max(0, (w.sold ?? 1) - 1) };
    tk.local(tk.read().map((x) => (x.code === t.code ? cancelled : x)));
    ws.local(ws.read().map((x) => (x.id === w.id ? nw : x)));
    commitBatch([tkToBatch(cancelled), wsToBatch(nw)]);
    notify(t.userId, "Tiket dibatalkan otomatis", `Pembayaran tiket ${t.code} tidak masuk dalam 15 menit, jadi tiket dibatalkan.`, "/pembelian");
  }
  return stale.length;
}

/** UMKM pemilik mengonfirmasi kehadiran peserta di lokasi lewat kode receipt. */
export function confirmAttendance(code: string): Result<WorkshopTicket> {
  const owner = currentOwner();
  const t = tk.read().find((x) => x.code === code.trim().toUpperCase());
  const w = t && ws.read().find((x) => x.id === t.workshopId);
  if (!owner || !t || !w || w.ownerId !== owner) return { ok: false, error: "Kode receipt tidak ditemukan di workshop ini." };
  if (t.status === "dibatalkan") return { ok: false, error: "Tiket ini sudah dibatalkan." };
  if (t.status === "menunggu") return { ok: false, error: "Tiket ini belum dibayar. Minta peserta menyelesaikan pembayaran." };
  const next = { ...t, status: "dikonfirmasi" as TicketStatus };
  tk.write(tk.read().map((x) => (x.code === t.code ? next : x)));
  return { ok: true, value: next };
}
