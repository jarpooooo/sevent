import type { Order } from "../../../lib/domain/types";

export type Row = { o: Order; sample: boolean };

export const when = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export const tone = (s: Order["status"]) => (s === 0 ? "wait" : s === 5 ? "idle" : "ok");
