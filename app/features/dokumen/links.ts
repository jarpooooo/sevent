/** Alamat pratinjau dokumen. Tanpa impor lain supaya aman dipakai dari store mana pun. */
export type DokJenis = "invoice" | "surat-jalan" | "laporan" | "rekon" | "nota-produk" | "nota-workshop" | "tiket-workshop" | "invoice-usaha-produk" | "invoice-usaha-workshop" | "daftar-peserta" | "invoice-pembelian-produk" | "invoice-pembelian-workshop";
export const dokUrl = (jenis: DokJenis, id: string) => `/dokumen?id=${encodeURIComponent(id)}&jenis=${jenis}`;
