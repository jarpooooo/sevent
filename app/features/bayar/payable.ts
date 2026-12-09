"use client";

import { useEffect } from "react";
import { waktu } from "../../lib/format";
import { MIDTRANS_ON, syncPayment } from "../../lib/midtrans";
import { isCourier, orderStatusLabel, SHIPPING_LABEL, type SaleKind } from "../../lib/domain/commerce";
import { TICKET_STATUS_LABEL } from "../../lib/domain/workshop";
import { useProductOrders, useProductOrdersReady, useProducts } from "../produk/store";
import { useTickets, useTicketsReady, useWorkshops, useWorkshopsReady } from "../workshop/store";
import { fmtDate, fmtTime } from "../workshop/ui";
import { dokUrl } from "../dokumen/links";

/**
 * Satu tagihan yang dibayar ke UMKM: tiket workshop berbayar atau pesanan produk.
 * Bentuk seragam ini dipakai halaman bayar, halaman berhasil, nota pembeli, dan invoice UMKM.
 */
export type Payable = {
  kind: SaleKind;
  id: string;
  /** nomor invoice/nota */
  nomor: string;
  title: string;
  image?: string;
  seller: string;
  sellerId: string;
  buyerId: string;
  buyer: { name: string; email: string; address?: string };
  items: { uraian: string; qty: number; satuan: string; harga: number; nilai: number }[];
  total: number;
  /** cara bayar dari Midtrans (mis. Virtual account Mandiri, QRIS), terisi setelah lunas */
  metode?: string;
  /** referensi pembayaran dari Midtrans (nomor VA atau ID transaksi) */
  ref?: string;
  waiting: boolean;
  paid: boolean;
  cancelled: boolean;
  statusLabel: string;
  createdAt: string;
  paidAt?: string;
  /** batas bayar (ms) untuk tagihan yang menunggu */
  expiresMs?: number;
  note?: string;
  /** baris tambahan (jadwal workshop, alamat kirim) */
  extra: [string, string][];
  /** tautan tiket bila workshop */
  ticketHref?: string;
};

export const kindParam = (j: string | null): SaleKind | null => (j === "tiket" || j === "workshop" ? "workshop" : j === "produk" ? "produk" : null);
export const payParam = (k: SaleKind) => (k === "workshop" ? "tiket" : "produk");

/** Null bila jenis, id, atau datanya tidak ada. */
const asked = new Set<string>();

/** Tagihan yang sudah lunas tapi belum punya cara bayar (dibayar sebelum fitur Midtrans lengkap): minta server melengkapinya sekali. */
function useBackfillMethod(kind: SaleKind | null, id: string | null, lunas: boolean, metode?: string) {
  useEffect(() => {
    if (!MIDTRANS_ON || !kind || !id || !lunas || metode) return;
    const key = `${kind}:${id}`;
    if (asked.has(key)) return;
    asked.add(key);
    void syncPayment(kind, id).catch(() => asked.delete(key));
  }, [kind, id, lunas, metode]);
}

export function usePayable(kind: SaleKind | null, id: string | null): Payable | null {
  const p = usePayableRaw(kind, id);
  useBackfillMethod(kind, id, !!p?.paid, p?.metode);
  return p;
}

/** true setelah store tagihan relevan selesai memuat snapshot pertama dari Firestore. */
export function usePayableReady(kind: SaleKind | null): boolean {
  const tkReady = useTicketsReady();
  const wsReady = useWorkshopsReady();
  const poReady = useProductOrdersReady();
  if (!kind) return true;
  return kind === "workshop" ? tkReady && wsReady : poReady;
}

function usePayableRaw(kind: SaleKind | null, id: string | null): Payable | null {
  const tickets = useTickets();
  const workshops = useWorkshops();
  const orders = useProductOrders();
  const products = useProducts();
  if (!kind || !id) return null;
  if (kind === "workshop") {
    const t = tickets.find((x) => x.code === id);
    if (!t) return null;
    const w = workshops.find((x) => x.id === t.workshopId);
    return {
      kind,
      id: t.code,
      nomor: `INV-${t.code}`,
      title: w?.title ?? "Workshop",
      image: w?.image,
      seller: w?.organizer ?? "UMKM",
      sellerId: w?.ownerId ?? "",
      buyerId: t.userId,
      buyer: { name: t.name, email: t.email },
      items: [{ uraian: `Tiket workshop: ${w?.title ?? "Workshop"}`, qty: t.qty, satuan: "tiket", harga: t.amount, nilai: t.amount * t.qty }],
      total: t.amount * t.qty,
      metode: t.payMethod,
      ref: t.payRef,
      waiting: t.status === "menunggu",
      paid: t.status === "lunas" || t.status === "dikonfirmasi" || t.status === "terdaftar",
      cancelled: t.status === "dibatalkan",
      statusLabel: TICKET_STATUS_LABEL[t.status],
      createdAt: t.createdAt,
      paidAt: t.paidAt,
      expiresMs: t.expiresMs,
      note: t.note,
      extra: w ? [["Dipesan", waktu(t.createdAt)], ...(t.paidAt ? ([["Dibayar", waktu(t.paidAt)]] as [string, string][]) : []), ["Jadwal", `${fmtDate(w.date)}, ${fmtTime(w)}`], ["Lokasi", `${w.venue}, ${w.address}`], ["Kode tiket", t.code]] : [["Kode tiket", t.code]],
      ticketHref: dokUrl("tiket-workshop", t.code),
    };
  }
  const o = orders.find((x) => x.id === id);
  if (!o) return null;
  return {
    kind,
    id: o.id,
    nomor: `INV-${o.id}`,
    title: o.title,
    image: products.find((p) => p.id === o.productId)?.image,
    seller: o.seller,
    sellerId: o.sellerId,
    buyerId: o.buyerId,
    buyer: { name: o.name, email: o.email, address: isCourier(o.shipping) || !o.shipping ? o.address : `Ambil sendiri${o.pickup ? `, ${o.pickup}` : ", di tempat penjual"}` },
    items: [
      { uraian: o.title, qty: o.qty, satuan: o.unit, harga: o.price, nilai: o.qty * o.price },
      ...(isCourier(o.shipping) ? [{ uraian: `Ongkir ${SHIPPING_LABEL[o.shipping!]}`, qty: 1, satuan: "paket", harga: o.ongkir ?? 0, nilai: o.ongkir ?? 0 }] : []),
    ],
    total: o.amount,
    metode: o.payMethod,
    ref: o.payRef,
    waiting: o.status === "menunggu",
    paid: o.status !== "menunggu" && o.status !== "dibatalkan",
    cancelled: o.status === "dibatalkan",
    statusLabel: orderStatusLabel(o),
    expiresMs: o.expiresMs,
    createdAt: o.createdAt,
    paidAt: o.paidAt,
    note: o.note,
    extra: [
      ["Dipesan", waktu(o.createdAt)],
      ...(o.paidAt ? ([["Dibayar", waktu(o.paidAt)]] as [string, string][]) : []),
      ["Cara terima", o.shipping ? SHIPPING_LABEL[o.shipping] : "Dikirim penjual"],
      isCourier(o.shipping) || !o.shipping ? ["Alamat kirim", o.address] : ["Tempat pengambilan", o.pickup || "Diinformasikan penjual"],
      ...(o.resi ? ([["Nomor resi", o.resi]] as [string, string][]) : []),
      ["Nomor pesanan", o.id],
    ],
  };
}
