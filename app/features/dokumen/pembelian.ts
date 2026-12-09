"use client";

import { useMemo } from "react";
import type { PembelianInput } from "../../lib/documents/context";
import { usePayable } from "../bayar/payable";
import { useTickets, useWorkshops } from "../workshop/store";

export type PembelianDok = { input: Omit<PembelianInput, "now">; /** workshop asal tiket, untuk tautan kembali penyelenggara */ workshopId?: string; buyerId: string; sellerId: string; waiting: boolean; paid: boolean; cancelled: boolean };

/**
 * Susun data nota dan tiket dari satu pembelian Pengguna (tiket workshop atau pesanan produk).
 * Null bila pembeliannya tidak ada. `buyerId` dipakai halaman pratinjau untuk memastikan hanya pemiliknya yang membuka.
 */
export function usePembelianDok(sale: "produk" | "workshop", id: string | null): PembelianDok | null {
  const p = usePayable(sale === "workshop" ? "workshop" : "produk", id);
  const tickets = useTickets();
  const workshops = useWorkshops();
  return useMemo(() => {
    if (!p) return null;
    const t = sale === "workshop" ? tickets.find((x) => x.code === p.id) : undefined;
    const w = t ? workshops.find((x) => x.id === t.workshopId) : undefined;
    return {
      workshopId: t?.workshopId,
      buyerId: p.buyerId,
      sellerId: p.sellerId,
      waiting: p.waiting,
      paid: p.paid,
      cancelled: p.cancelled,
      input: {
        sale,
        id: p.id,
        nomor: p.nomor,
        penjual: p.seller,
        pembeli: { nama: p.buyer.name, email: p.buyer.email, alamat: p.buyer.address },
        items: p.items,
        total: p.total,
        metode: p.metode,
        ref: p.ref,
        createdAt: p.createdAt,
        paidAt: p.paidAt,
        statusLabel: p.statusLabel,
        catatan: p.note,
        acara: w
          ? { judul: w.title, penyelenggara: w.organizer, tanggal: w.date, start: w.start, end: w.end, venue: w.venue, address: w.address, harga: w.price }
          : undefined,
      },
    };
  }, [p, sale, tickets, workshops]);
}
