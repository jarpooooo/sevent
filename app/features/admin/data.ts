"use client";

import { useMemo } from "react";
import type { Order } from "../../lib/domain/types";
import type { ProductOrder } from "../../lib/domain/commerce";
import type { WorkshopTicket } from "../../lib/domain/workshop";
import { initialProfil, type Profil, useProfil } from "../akun/profil";
import { DEMO_PENGGUNA, type PenggunaAkun, useAllPengguna } from "../auth/pengguna";
import { ACCOUNTS } from "../auth/session";
import { useProductOrders } from "../produk/store";
import { SAMPLES } from "../umkm/pesanan/samples";
import { useOrders } from "../umkm/pesanan/orders";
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

/** Akun demo milik browser ini (profil tersimpan, atau data bawaan akun demo bila belum disimpan). */
function real(kind: Kind, saved: Profil | null | undefined): Akun | null {
  if (saved === undefined) return null;
  return { id: `${kind}-demo`, kind, sample: false, joined: saved?.submittedAt ?? at("2026-11-01"), p: initialProfil(ACCOUNTS[kind], saved) };
}

export function useAkun(kind: Kind): Akun[] {
  const saved = useProfil(kind);
  return useMemo(() => {
    const r = real(kind, saved);
    return [...(r ? [r] : []), ...(kind === "umkm" ? SAMPLE_UMKM : SAMPLE_PABRIK)];
  }, [kind, saved]);
}

export const useAkunById = (kind: Kind, id: string | null) => useAkun(kind).find((a) => a.id === id);

export type Pesanan = { o: Order; sample: boolean };

export function usePesanan(): Pesanan[] {
  const orders = useOrders();
  return useMemo(() => [...orders.map((o) => ({ o, sample: false })), ...SAMPLES.map((r) => ({ o: r.o, sample: true }))], [orders]);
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
const PAID_ORDER = new Set(["lunas", "dikirim", "selesai"]);

export function usePenggunaAdmin(): AdminPengguna[] {
  const realUsers = useAllPengguna();
  const tickets = useTickets();
  const orders = useProductOrders();

  return useMemo(() => {
    const seen = new Set(realUsers.map((u) => u.email.toLowerCase()));
    const combined: { akun: PenggunaAkun; sample: boolean }[] = [
      ...realUsers.map((akun) => ({ akun, sample: false })),
      ...SAMPLE_PENGGUNA.filter((s) => !seen.has(s.email.toLowerCase())).map((akun) => ({ akun, sample: true })),
    ];

    return combined.map(({ akun, sample }) => {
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
  }, [realUsers, tickets, orders]);
}

export function usePenggunaById(id: string | null): AdminPengguna | undefined {
  return usePenggunaAdmin().find((u) => u.id === id);
}
