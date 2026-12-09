import type { Order, PengeluaranStatus } from "./types";

/**
 * Status Compliance Lock sebuah pesanan. Lot hanya bisa dipesan setelah EXIM meloloskannya (tayang di katalog), jadi pesanan
 * atas lot itu tidak menunggu pemeriksaan EXIM lagi: statusnya "terpenuhi" sejak dibuat. Yang masih menghalangi hanya
 * keputusan EXIM per pesanan yang disengaja ("Minta dokumen" atau "Tahan"), dan itu tidak berlaku bila barang sudah keluar.
 * Nilai lama "draf" dan "verifikasi" di data pesanan dianggap terpenuhi.
 */
export const lockOf = (o: Pick<Order, "statusPengeluaran" | "status">): PengeluaranStatus =>
  o.status < 3 && (o.statusPengeluaran === "ditahan" || o.statusPengeluaran === "dokumen") ? o.statusPengeluaran : "terpenuhi";
