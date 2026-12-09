/** Tiga dokumen administrasi yang dihasilkan dari satu sumber data transaksi. Template ada di public/templates. */
export type DocKind = "invoice" | "surat-jalan" | "laporan" | "rekon" | "nota-produk" | "nota-workshop" | "tiket-workshop" | "invoice-usaha-produk" | "invoice-usaha-workshop" | "daftar-peserta" | "invoice-pembelian-produk" | "invoice-pembelian-workshop";

/** "order" = dokumen pesanan lot (pabrik, EXIM, admin). "pembelian" = nota dan tiket untuk Pengguna yang membeli produk atau workshop UMKM. "usaha" = invoice penjualan dan daftar peserta untuk UMKM penjual. */
export type DocScope = "order" | "pembelian" | "usaha";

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
  "surat-jalan": {
    kind: "surat-jalan",
    title: "Surat jalan",
    template: "surat-jalan.docx",
    prefix: "surat-jalan",
    desc: "Pengiriman material dari pabrik ke penerima: barang, pengangkutan, dan serah terima.",
    scope: "order",
    roles: ["pabrik", "admin"],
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
  "invoice-pembelian-produk": {
    kind: "invoice-pembelian-produk",
    title: "Invoice pembelian produk",
    template: "invoice-usaha-produk.docx",
    prefix: "invoice-pembelian-produk",
    desc: "Rincian pesanan produk yang kamu beli dari UMKM, beserta cara terima.",
    scope: "pembelian",
    roles: ["pengguna"],
  },
  "invoice-pembelian-workshop": {
    kind: "invoice-pembelian-workshop",
    title: "Invoice pembelian tiket",
    template: "invoice-usaha-workshop.docx",
    prefix: "invoice-pembelian-tiket",
    desc: "Rincian tiket workshop yang kamu beli dari UMKM penyelenggara.",
    scope: "pembelian",
    roles: ["pengguna"],
  },
  "invoice-usaha-produk": {
    kind: "invoice-usaha-produk",
    title: "Invoice penjualan produk",
    template: "invoice-usaha-produk.docx",
    prefix: "invoice-penjualan-produk",
    desc: "Rincian pesanan produk, komisi platform, dan pendapatan bersih usahamu.",
    scope: "usaha",
    roles: ["umkm"],
  },
  "invoice-usaha-workshop": {
    kind: "invoice-usaha-workshop",
    title: "Invoice penjualan workshop",
    template: "invoice-usaha-workshop.docx",
    prefix: "invoice-penjualan-workshop",
    desc: "Rincian tiket workshop, komisi platform, dan pendapatan bersih usahamu.",
    scope: "usaha",
    roles: ["umkm"],
  },
  "daftar-peserta": {
    kind: "daftar-peserta",
    title: "Daftar peserta workshop",
    template: "daftar-peserta-workshop.docx",
    prefix: "daftar-peserta",
    desc: "Peserta terdaftar beserta status pembayaran dan kehadiran.",
    scope: "usaha",
    roles: ["umkm"],
  },
};

export const DOC_ORDER: DocKind[] = ["invoice", "surat-jalan", "laporan", "rekon", "nota-produk", "invoice-pembelian-produk", "nota-workshop", "invoice-pembelian-workshop", "tiket-workshop", "invoice-usaha-produk", "invoice-usaha-workshop", "daftar-peserta"];

/** Dokumen yang boleh dilihat peran tertentu, per jenis (pesanan lot atau pembelian Pengguna). */
export const docsFor = (role: string, scope: DocScope = "order"): DocKind[] =>
  DOC_ORDER.filter((k) => DOC_SPECS[k].scope === scope && DOC_SPECS[k].roles.includes(role));