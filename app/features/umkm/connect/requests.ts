"use client";

import { useSyncExternalStore } from "react";
import { CLOUD } from "../../../lib/cloud/config";
import { makeDataStore } from "../../../lib/cloud/store";
import { readSession } from "../../auth/session";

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

const KEY = "kn-connect-req-v1";
const EMPTY: ConnectRequest[] = [];
const { read, write, subscribe } = makeDataStore<ConnectRequest>({
  local: { key: KEY, seed: EMPTY },
  cloud: {
    collection: "connect_requests",
    idField: "id",
    scope: (s) => (!s?.uid ? null : s.role === "admin" ? [] : s.role === "pabrik" ? [["factoryId", "==", s.uid]] : [["requesterId", "==", s.uid]]),
  },
});

export const useConnectRequests = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function addConnectRequest(
  req: Omit<ConnectRequest, "id" | "status" | "createdAt">,
): ConnectRequest {
  const item: ConnectRequest = {
    ...req,
    id: `MC-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    status: "menunggu",
    createdAt: new Date().toISOString(),
    ...(CLOUD && readSession()?.uid ? { requesterId: readSession()!.uid! } : {}),
  };
  write([item, ...read()]);
  return item;
}

export function cancelConnectRequest(id: string) {
  write(read().filter((r) => r.id !== id));
}
