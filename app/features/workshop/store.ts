"use client";

import { useSyncExternalStore } from "react";
import { dokUrl } from "../dokumen/links";
import { isVerified } from "../auth/pengguna";
import { readSession } from "../auth/session";
import { notify } from "../notif/store";
import { commitBatch, makeDataStore, plain } from "../../lib/cloud/store";
import { isExpired, PAY_WINDOW_MS } from "../../lib/domain/commerce";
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
const tkToBatch = (t: WorkshopTicket) => {
  const { code, ...rest } = t;
  return { col: "workshop_tickets", id: code, data: rest as Record<string, unknown> };
};

// Snapshot server = data contoh bertanggal build: daftar ikut dirender ke HTML statis (LCP tidak menunggu JS),
// lalu setelah hidrasi diganti data dari Firestore.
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
export const useWorkshopsReady = () => useSyncExternalStore(ws.subscribe, ws.ready, () => false);
export const useTicketsReady = () => useSyncExternalStore(tk.subscribe, tk.ready, () => false);
/** false selama render server dan hidrasi; tidak membuka listener workshops pada halaman non-workshop. */
export const useHydrated = () => useSyncExternalStore(noSubscribe, () => true, () => false);

/** Pemilik workshop untuk sesi sekarang: uid UMKM. Null bila bukan UMKM. */
export function currentOwner(): string | null {
  const s = readSession();
  if (s?.role !== "umkm") return null;
  return s.uid ?? null;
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
    const sold = Math.max(old.sold ?? 0, tk.read().filter((t) => t.workshopId === id && t.status !== "dibatalkan").length);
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
  void ws.patch(id, { status });
  return { ok: true, value: null };
}

/** Tindakan Admin: buka atau tutup pendaftaran workshop siapa pun, lalu beri tahu penyelenggaranya. */
export function adminSetWorkshopStatus(id: string, status: Workshop["status"]) {
  const w = ws.read().find((x) => x.id === id);
  if (!w || w.status === status) return;
  void ws.patch(id, { status });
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
  // tiket berbayar tidak boleh dibatalkan diam-diam: belum ada alur pengembalian dana, jadi workshop dengan peserta berbayar tidak bisa dihapus
  if (before.some((t) => t.workshopId === id && t.amount > 0 && (t.status === "lunas" || t.status === "dikonfirmasi"))) {
    return { ok: false, error: "Workshop ini punya peserta yang sudah membayar. Tutup pendaftarannya, lalu hubungi admin untuk pengembalian dana." };
  }
  const cancelled = before.map((t) => (t.workshopId === id && t.status !== "dibatalkan" ? { ...t, status: "dibatalkan" as TicketStatus } : t));
  const changed = cancelled.filter((t, i) => t !== before[i]);
  ws.local(ws.read().filter((x) => x.id !== id));
  tk.local(cancelled);
  void commitBatch([
    ...changed.map((t) => ({ col: "workshop_tickets", id: t.code, data: { status: "dibatalkan" }, update: true })),
    { col: "workshops", id, data: null },
  ]);
  return { ok: true, value: null };
}

/**
 * Beli tiket. Semua syarat dibaca ulang dari sesi dan data tersimpan: Pengguna terverifikasi,
 * workshop buka, belum lewat, kuota tersisa, dan belum punya tiket aktif di workshop yang sama.
 * Workshop berbayar: tiket "menunggu" bayar lewat Midtrans (kursi ditahan) sampai server menandainya lunas.
 * Workshop gratis: langsung "terdaftar".
 */
export async function bookTicket(workshopId: string, note: string): Promise<Result<WorkshopTicket>> {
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
    ...(free ? { paidAt: now.toISOString() } : { expiresMs: now.getTime() + PAY_WINDOW_MS }),
  };
  // tiket dan penghitung kursi ditulis dalam satu batch: update field `sold` saja agar aman terhadap perubahan penyelenggara
  const nextSold = (w.sold ?? 0) + 1;
  const nw = { ...w, sold: nextSold };
  tk.local([t, ...tickets]);
  ws.local(ws.read().map((x) => (x.id === w.id ? nw : x)));
  // tunggu server: kuota habis atau aturan lain menolak, jangan terbitkan tiket atau lanjut ke pembayaran
  if (!(await commitBatch([tkToBatch(t), { col: "workshops", id: w.id, data: { soldBy: t.code }, inc: { sold: 1 }, update: true }]))) {
    tk.local(tk.read().filter((x) => x.code !== t.code));
    ws.local(ws.read().map((x) => (x.id === w.id ? w : x)));
    return { ok: false, error: "Server menolak pendaftaran. Kuota mungkin sudah penuh. Muat ulang lalu coba lagi." };
  }
  if (free) {
    notify(t.userId, "Pendaftaran berhasil", `Tiket ${t.code} untuk ${w.title} sudah terbit.`, dokUrl("tiket-workshop", t.code));
    notify(w.ownerId, "Peserta baru", `${t.name} mendaftar ${w.title} (gratis).`, `/kelola-workshop/peserta?id=${w.id}`);
  }
  return { ok: true, value: t };
}

const cancellingTickets = new Set<string>();
const failedExpireTickets = new Set<string>();

/** Peserta membatalkan tiketnya sendiri (kuota kembali). Tiket yang sudah dikonfirmasi hadir tidak bisa dibatalkan. */
export function cancelTicket(code: string): Result<null> {
  if (cancellingTickets.has(code)) return { ok: false, error: "Sedang membatalkan tiket..." };
  const s = readSession();
  const t = tk.read().find((x) => x.code === code);
  if (!t || !s || t.userId !== s.uid) return { ok: false, error: "Tiket tidak ditemukan." };
  if (t.status === "dikonfirmasi" || t.status === "dibatalkan") return { ok: false, error: "Tiket ini tidak bisa dibatalkan." };
  // belum ada alur pengembalian dana lewat Midtrans: tiket yang sudah dibayar tidak boleh dibatalkan sendiri
  if (t.status === "lunas") return { ok: false, error: "Tiket yang sudah dibayar tidak bisa dibatalkan dari sini. Hubungi penyelenggara untuk pengembalian dana." };
  cancellingTickets.add(code);
  const cancelled: WorkshopTicket = { ...t, status: "dibatalkan" };
  tk.local(tk.read().map((x) => (x.code === code ? cancelled : x)));
  tkPending.local(tkPending.read().filter((x) => x.code !== code));
  const finish = async (w: Workshop | undefined) => {
    try {
      if (!w) return;
      const nextSold = Math.max(0, (w.sold ?? 1) - 1);
      ws.local(ws.read().map((x) => (x.id === w.id ? { ...x, sold: nextSold } : x)));
      const ok = await commitBatch([
        { col: "workshop_tickets", id: code, data: { status: "dibatalkan" }, update: true },
        { col: "workshops", id: w.id, data: { soldBy: code }, inc: { sold: -1 }, update: true },
      ]);
      if (ok) {
        notify(w.ownerId, "Tiket dibatalkan", `${t.name} membatalkan tiket ${w.title}. Kursi kembali tersedia.`, `/kelola-workshop/peserta?id=${w.id}`);
      }
    } finally {
      cancellingTickets.delete(code);
    }
  };
  const w = ws.read().find((x) => x.id === t.workshopId);
  if (w) void finish(w);
  else void readWorkshopDoc(t.workshopId).then((doc) => finish(doc));
  return { ok: true, value: null };
}

/**
 * Batalkan tiket berbayar yang menunggu bayar dan sudah lewat 15 menit, lalu kembalikan kursinya. Dijaga anti-loop &
 * anti-kebocoran kuota bila beberapa tiket kedaluwarsa bersamaan pada workshop yang sama.
 */
export async function expireTickets(): Promise<number> {
  const s = readSession();
  if (!s?.uid) return 0;
  const stale = tkPending.read().filter((t) => isExpired(t) && !cancellingTickets.has(t.code) && !failedExpireTickets.has(t.code));
  if (!stale.length) return 0;
  const cache = new Map<string, Workshop>();
  let done = 0;
  for (const t of stale) {
    cancellingTickets.add(t.code);
    try {
      tkPending.local(tkPending.read().filter((x) => x.code !== t.code));
      let w = cache.get(t.workshopId) ?? ws.read().find((x) => x.id === t.workshopId) ?? (await readWorkshopDoc(t.workshopId));
      if (!w) continue;
      const nextSold = Math.max(0, (w.sold ?? 1) - 1);
      w = { ...w, sold: nextSold };
      cache.set(t.workshopId, w);
      const cancelled: WorkshopTicket = { ...t, status: "dibatalkan" };
      tk.local(tk.read().map((x) => (x.code === t.code ? cancelled : x)));
      ws.local(ws.read().map((x) => (x.id === w!.id ? w! : x)));
      const ok = await commitBatch([
        { col: "workshop_tickets", id: t.code, data: { status: "dibatalkan" }, update: true },
        { col: "workshops", id: w.id, data: { soldBy: t.code }, inc: { sold: -1 }, update: true },
      ]);
      if (ok) {
        done++;
        failedExpireTickets.delete(t.code);
        notify(t.userId, "Tiket dibatalkan otomatis", `Pembayaran tiket ${t.code} tidak masuk dalam 15 menit, jadi tiket dibatalkan.`, "/pembelian");
      } else {
        failedExpireTickets.add(t.code);
      }
    } finally {
      cancellingTickets.delete(t.code);
    }
  }
  return done;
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
  void tk.patch(t.code, { status: "dikonfirmasi" });
  return { ok: true, value: next };
}
