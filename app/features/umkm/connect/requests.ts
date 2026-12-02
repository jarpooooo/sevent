"use client";

import { useSyncExternalStore } from "react";
import { makeDataStore } from "../../../lib/cloud/store";

/**
 * Permintaan penerimaan Perca gratis (Grade C & D, gratis Rp0, tanpa pembayaran, diantar pabrik).
 * Disimpan di localStorage browser untuk demo; akan disambungkan ke halaman Perca gratision pabrik di Tahap 2.
 */
export type ConnectRequestStatus = "menunggu" | "disetujui" | "selesai";

export type ConnectRequest = {
  id: string;
  slug: string;
  code: string;
  title: string;
  qty: number;
  unit: "kg";
  origin: string;
  province: string;
  note?: string;
  requesterName: string;
  requesterBusiness: string;
  status: ConnectRequestStatus;
  createdAt: string;
  /** mode Firebase: uid UMKM pemohon dan uid pabrik pemilik lot */
  requesterId?: string;
  factoryId?: string;
};

const EMPTY: ConnectRequest[] = [];
const { read, subscribe } = makeDataStore<ConnectRequest>({
  cloud: {
    collection: "connect_requests",
    idField: "id",
    scope: (s) => (!s?.uid ? null : s.role === "admin" ? [] : s.role === "pabrik" ? [["factoryId", "==", s.uid]] : [["requesterId", "==", s.uid]]),
  },
});

export const useConnectRequests = () => useSyncExternalStore(subscribe, read, () => EMPTY);
