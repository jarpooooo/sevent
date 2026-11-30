"use client";

import { useSyncExternalStore } from "react";
import { makeStore } from "../../../lib/local-store";

/**
 * Permintaan penerimaan Material Connect (Grade C & D, gratis Rp0, tanpa pembayaran, diantar pabrik).
 * Disimpan di localStorage browser untuk demo; akan disambungkan ke halaman Material Connection pabrik di Tahap 2.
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
};

const KEY = "kn-connect-req-v1";
const EMPTY: ConnectRequest[] = [];
const { read, write, subscribe } = makeStore<ConnectRequest>(KEY, EMPTY);

export const useConnectRequests = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function addConnectRequest(
  req: Omit<ConnectRequest, "id" | "status" | "createdAt">,
): ConnectRequest {
  const item: ConnectRequest = {
    ...req,
    id: `MC-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    status: "menunggu",
    createdAt: new Date().toISOString(),
  };
  write([item, ...read()]);
  return item;
}

export function cancelConnectRequest(id: string) {
  write(read().filter((r) => r.id !== id));
}
