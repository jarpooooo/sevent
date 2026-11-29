"use client";

import { useMemo } from "react";
import { salesOf } from "../../lib/domain/commerce";
import { useProfil } from "../akun/profil";
import { useAccount, useSession } from "../auth/session";
import { useProductOrders } from "../produk/store";
import { DEMO_OWNER, useTickets, useWorkshops } from "../workshop/store";

/** Pemilik usaha untuk sesi UMKM: uid Google, atau pemilik demo. Sama dengan `currentOwner()` di store. */
export function useOwnerId() {
  const s = useSession();
  return s?.uid ?? DEMO_OWNER;
}

/** Nama usaha UMKM untuk workshop, produk, invoice, dan laporan: profil tersimpan, lalu data akun. */
export function useUmkmName() {
  const account = useAccount();
  const profil = useProfil("umkm");
  return profil?.business || account?.business || account?.name || "UMKM";
}

/** Semua transaksi berhasil milik UMKM yang sedang masuk (tiket workshop berbayar dan pesanan produk lunas). */
export function useMySales() {
  const owner = useOwnerId();
  const workshops = useWorkshops();
  const tickets = useTickets();
  const orders = useProductOrders();
  return useMemo(() => salesOf(owner, workshops, tickets, orders), [owner, workshops, tickets, orders]);
}
