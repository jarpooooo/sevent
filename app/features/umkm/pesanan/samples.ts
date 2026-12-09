import type { Order } from "../../../lib/domain/types";

export type Row = { o: Order };

export { waktu as when } from "../../../lib/format";

export const tone = (s: Order["status"], batal = false) => (batal ? "idle" : s === 0 ? "wait" : s === 5 ? "idle" : "ok");
