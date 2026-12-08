import type { Order } from "../../../lib/domain/types";

export type Row = { o: Order };

export const when = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export const tone = (s: Order["status"], batal = false) => (batal ? "idle" : s === 0 ? "wait" : s === 5 ? "idle" : "ok");
