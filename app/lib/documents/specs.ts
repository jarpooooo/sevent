/** Tiga dokumen administrasi yang dihasilkan dari satu sumber data transaksi. Template ada di public/templates. */
export type DocKind = "invoice" | "laporan" | "rekon" | "nota-produk" | "nota-workshop" | "tiket-workshop";

/** "order" = dokumen pesanan lot (pabrik, EXIM, admin). "pembelian" = nota dan tiket untuk Pengguna yang membeli produk atau workshop UMKM. */
export type DocScope = "order" | "pembelian";

export type DocSpec = {
  kind: DocKind;
  title: string;
  /** nama berkas template di public/templates */
  template: string;
  /** awalan nama berkas unduhan */
  prefix: string;
  desc: string;
  scope: DocScope;
  /**
   * Siapa yang boleh mengunduh. Akses UMKM: invoice saja. Laporan kepabeanan untuk pabrik, EXIM, admin.
   * Lembar fiskal dan stok tidak untuk UMKM.
   */
  roles: string[];
};

export const DOC_SPECS: Record<DocKind, DocSpec> = {
  invoice: {
    kind: "invoice",
    title: "Invoice komersial",
    template: "invoice-komersial.docx",
    prefix: "invoice",
    desc: "Siapa membeli apa, berapa jumlahnya, dan berapa tagihannya.",
    scope: "order",
    roles: ["umkm", "pabrik", "admin"],
  },
  laporan: {
    kind: "laporan",
    title: "Laporan pendukung kepabeanan",
    template: "laporan-pendukung-kepabeanan.docx",
    prefix: "laporan-kepabeanan",
    desc: "Asal barang, klasifikasi, dan status persyaratan pengeluaran.",
    scope: "order",
    roles: ["pabrik", "admin"],
  },
  rekon: {
    kind: "rekon",
    title: "Rekonsiliasi fiskal dan stok",
    template: "rekonsiliasi-fiskal-stok.docx",
    prefix: "rekonsiliasi",
    desc: "Kewajiban fiskal dan kecocokan stok sistem dengan stok fisik.",
    scope: "order",
    roles: ["pabrik", "admin"],
  },
  "nota-produk": {
    kind: "nota-produk",
    title: "Nota pembayaran produk",
    template: "nota-produk.docx",
    prefix: "nota-produk",
    desc: "Bukti pembayaran pesanan produk kepada UMKM.",
    scope: "pembelian",
    roles: ["pengguna"],
  },
  "nota-workshop": {
    kind: "nota-workshop",
    title: "Nota pembayaran workshop",
    template: "nota-workshop.docx",
    prefix: "nota-workshop",
    desc: "Bukti pembayaran tiket workshop kepada UMKM.",
    scope: "pembelian",
    roles: ["pengguna"],
  },
  "tiket-workshop": {
    kind: "tiket-workshop",
    title: "Tiket workshop",
    template: "tiket-workshop.docx",
    prefix: "tiket-workshop",
    desc: "Bukti pendaftaran yang ditunjukkan di lokasi workshop.",
    scope: "pembelian",
    roles: ["pengguna"],
  },
};

export const DOC_ORDER: DocKind[] = ["invoice", "laporan", "rekon", "nota-produk", "nota-workshop", "tiket-workshop"];

/** Dokumen yang boleh dilihat peran tertentu, per jenis (pesanan lot atau pembelian Pengguna). */
export const docsFor = (role: string, scope: DocScope = "order"): DocKind[] =>
  DOC_ORDER.filter((k) => DOC_SPECS[k].scope === scope && DOC_SPECS[k].roles.includes(role));