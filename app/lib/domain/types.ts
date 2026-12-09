import type { GradeMeasure } from "./grading";

/**
 * Data katalog. SEMUA lot, harga, stok, MOQ, lokasi, dan ulasan di bawah ADALAH CONTOH DEMO untuk
 * mock up (bukan harga pasar, bukan stok asli). UI wajib menandainya. Foto adalah ilustrasi.
 *
 * Fokus pilot: cutting offcuts terpilah, lalu sisa gulungan dan perca. Satuan kg. MOQ default 5 kg.
 * Dua jalur penyaluran:
 *  - Bahan pilihan (Grade A & B): satu harga per kg untuk UMKM (potongan marketplace 5% dari penjualan pabrik).
 *  - Perca gratis (Grade C, D, dan E serta Perca campuran): gratis (Rp0), tanpa pembayaran, tanpa potongan marketplace, diantar pabrik.
 * Angka MOQ di sini hanya contoh demo.
 */
export type Category = "Sisa potongan" | "Sisa gulungan" | "Kain cacat" | "Perca campuran";
export const CATEGORIES: Category[] = ["Sisa potongan", "Sisa gulungan", "Kain cacat", "Perca campuran"];
export const CATEGORY_HELP: Record<Category, string> = {
  "Sisa potongan": "Sisa proses pemotongan pola, mis. perca denim, perca katun.",
  "Sisa gulungan": "Sisa panjang gulungan kain, mis. sisa gulungan twill.",
  "Kain cacat": "Tidak memenuhi standar QC pabrik, mis. cacat tenun, cacat warna.",
  "Perca campuran": "Potongan kecil campuran, mis. perca majun, perca mikro.",
};

/** Subkategori: jenis bahan kain. */
export const MATERIALS = [
  "Katun", "Denim", "Polyester", "Rayon", "Jersey", "Canvas",
  "Twill", "Linen", "Fleece", "Batik", "Satin", "Corduroy",
] as const;
export type Material = (typeof MATERIALS)[number];

/** Grade: tingkat kelayakan pemanfaatan. Grade A/B dihitung dari pengukuran lewat assessGrade (grading.ts). */
export type Grade = "A" | "B" | "C" | "D" | "E";
export const GRADES: Grade[] = ["A", "B", "C", "D", "E"];
export const GRADE_HELP: Record<Grade, string> = {
  A: "Siap potong, mendekati baru: minimal 95% layak pakai",
  B: "Layak pakai dengan batas ukuran atau cacat minor: minimal 80% layak pakai",
  C: "Perca yang masih bisa langsung dijahit",
  D: "Perca yang perlu diolah dulu",
  E: "Potongan mikro atau majun untuk isian dan daur ulang (lewat Perca gratis)",
};

/** Grade C, D, dan E serta Perca campuran masuk Perca gratis: gratis Rp0, tanpa pembayaran, diantar pabrik. */
export const isMaterialConnect = (l: { category: Category; grade: Grade }) =>
  l.category === "Perca campuran" || l.grade >= "C";

export type Unit = "kg";
export type BuyModel = "tetap";

export type Review = {
  initials: string;
  name: string;
  place: string;
  stars: number;
  date: string;
  qty: string;
  text: string;
  /** balasan berurutan: pabrik (penjual lot) dan UMKM pemberi ulasan */
  replies?: { role: "pabrik" | "umkm"; name: string; date: string; text: string }[];
};

export type Lot = {
  slug: string;
  /** kode lot yang tampil di foto dan panel beli */
  code: string;
  title: string;
  category: Category;
  /** subkategori bahan */
  material: Material;
  grade: Grade;
  /** hasil ukur untuk Grade A/B; kosong berarti "Belum dinilai" */
  measure?: GradeMeasure;
  unit: Unit;
  /** minimum beli (contoh demo) */
  moq: number;
  /** stok tersedia dan stok awal, dalam `unit` */
  stock: number;
  capacity: number;
  /** kota/kabupaten pabrik */
  origin: string;
  province: string;
  model: BuyModel;
  /** harga tetap per satuan */
  price?: number;
  photo: string;
  /** video lot (opsional): alamat berkas di penyimpanan */
  video?: string;
  /** object-position foto; foto yang sama dipotong berbeda untuk lot berbeda */
  focus: string;
  alt: string;
  spec: {
    jenis: string;
    komposisi: string;
    ukuran: string;
    warna: string;
    kondisi: string;
    kontaminasi: string;
  };
  notes: string;
  /** pabrik pemilik lot (demo: satu pabrik, id "pabrik"); dipakai agar dokumen memakai profil pabrik yang benar */
  ownerId?: string;
  /** mode Firebase: "tayang" = terlihat di katalog; "menunggu" = menunggu pabrik diverifikasi Admin */
  status?: "tayang" | "menunggu";
  /** kapan pabrik menambahkan lot (ISO); lot lama tidak punya, urutannya diperkirakan dari kode di slug */
  createdAt?: string;
  /** kapan EXIM pabrik meloloskan lot; lot baru tayang setelah ini terisi (lot lama diisi saat aturan EXIM-dulu berlaku) */
  eximAt?: string;
  /** alasan lot ditahan EXIM (kosong bila tidak ditahan) */
  eximNote?: string;
  /** mode Firebase: jumlah yang ditahan pesanan aktif (penghitung publik) */
  held?: number;
  /** foto tambahan dari pabrik (mode Firebase): tekstur, ukuran potongan, dan kode lot */
  gallery?: { tekstur?: string; skala?: string; kode?: string };
  /** nama usaha pabrik pemilik (mode Firebase) */
  ownerName?: string;
  reviews?: { average: number; counts: [number, number, number, number, number]; items: Review[] };
};

export const BUY_MODEL_LABEL: Record<BuyModel, string> = {
  tetap: "Bahan pilihan",
};

/** Dokumen pemasukan atau pengeluaran: jenis, nomor, tanggal. Diisi hanya bila ada; tidak ada isian bawaan. */
export type DokRef = { jenis: string; nomor: string; tanggal: string };

/**
 * Data kepabeanan per lot. Diisi pabrik, dikonfirmasi EXIM. Kosong berarti belum diisi dan dokumen
 * menandainya "menunggu"; HS Code, negara asal, dan nomor dokumen tidak pernah diisi otomatis.
 */
export type LotCustoms = {
  hsCode: string;
  negaraAsal: string;
  asalBahan: "" | "impor" | "domestik";
  kemasanJenis: string;
  kemasanJumlah: string;
  /** berat kotor dalam satuan lot, angka */
  beratKotor: string;
  dokPemasukan: DokRef;
  /** salinan identitas usaha pabrik (tanpa berkas bukti), supaya UMKM langsung bisa membuat invoice tanpa menunggu pabrik membuka pesanan */
  seller?: import("../../features/akun/profil").Profil;
};

/** Status pengeluaran barang (Compliance Lock). Hanya EXIM yang boleh menetapkan "terpenuhi". */
export type PengeluaranStatus = "draf" | "verifikasi" | "dokumen" | "ditahan" | "terpenuhi";
export const PENGELUARAN_LABEL: Record<PengeluaranStatus, string> = {
  draf: "Draf",
  verifikasi: "Menunggu verifikasi EXIM",
  dokumen: "Menunggu dokumen",
  ditahan: "Ditahan",
  terpenuhi: "Persyaratan terpenuhi",
};

/** Komponen kewajiban fiskal pada lembar rekonsiliasi. */
export type FiskalKey = "pabean" | "bm" | "ppnImpor" | "pph22" | "ppnbm" | "cukai" | "ppnDom";
export const FISKAL_LABEL: Record<FiskalKey, string> = {
  pabean: "Nilai pabean / dasar nilai",
  bm: "Bea Masuk (BM)",
  ppnImpor: "PPN impor",
  pph22: "PPh Pasal 22 impor",
  ppnbm: "PPnBM impor",
  cukai: "Cukai / pungutan lain",
  ppnDom: "PPN penyerahan domestik",
};
/** "belum" = belum diverifikasi. Itu BUKAN nihil: nominalnya tidak boleh dianggap Rp0. */
export type FiskalStatus = "belum" | "berlaku" | "dikecualikan" | "tidakBerlaku";
export type FiskalRow = { status: FiskalStatus; dasar: string; tarif: string; nominal: string };

/** Peran pengguna dan status pesanan dipakai bersama oleh klien dan server. */
export type Role = "umkm" | "pabrik" | "admin";
export type Courier = "JNE" | "J&T";
export type Pickup = "ambil" | "kirim";
/**
 * 0 Pesanan dibuat, 1 Pembayaran berhasil, 2 Barang dipersiapkan, 3 Dikirim atau siap diambil,
 * 4 Barang diterima, 5 Transaksi selesai (setelah masa komplain 48 jam).
 */
export type OrderStatus = 0 | 1 | 2 | 3 | 4 | 5;

export type Order = {
  id: string;
  slug: string;
  code: string;
  title: string;
  unit: Unit;
  qty: number;
  /** harga per satuan saat dipesan */
  price: number;
  pickup: Pickup;
  address?: string;
  /** data penerima saat checkout (NIB tidak tampil di checkout, tapi ikut tersimpan untuk invoice bila ada) */
  buyer?: {
    person: string;
    business: string;
    phone: string;
    email?: string;
    npwp?: string;
    nib?: string;
    /** alamat usaha (alamat kirim ada di `address`) */
    alamatUsaha?: string;
  };
  /** pabrik penjual (mode Firebase: uid pabrik pemilik lot) */
  sellerId?: string;
  /** UMKM pembeli (mode Firebase: uid) */
  buyerId?: string;
  /** salinan profil pabrik penjual (mode Firebase), ditulis pabrik; dipakai dokumen pesanan oleh UMKM dan Admin yang tidak bisa membaca profil pabrik */
  sellerProfil?: import("../../features/akun/profil").Profil;
  status: OrderStatus;
  createdAt: string;
  model: BuyModel;
  /** ringkasan produk saat dipesan, supaya halaman pesanan informatif tanpa membuka katalog */
  category?: Category;
  /** grade lot saat dipesan, supaya daftar pesanan menampilkannya tanpa membuka katalog */
  grade?: Grade;
  origin?: string;
  province?: string;
  photo?: string;
  focus?: string;
  alt?: string;
  /** cara bayar dan referensi dari Midtrans, diisi server saat pembayaran lunas */
  payMethod?: string;
  payRef?: string;
  /** batas bayar pesanan lot (ms); lewat batas, pesanan dibatalkan dan stok kembali */
  expiresMs?: number;
  /** terisi bila pesanan belum dibayar dibatalkan (status tetap 0) */
  cancelledAt?: string;
  cancelledBy?: "umkm" | "pabrik" | "otomatis";
  paidAt?: string;
  /** kurir lama dari pesanan sebelum pengantaran jadi tugas pabrik; tidak lagi dipilih di checkout */
  courier?: Courier;
  /** siapa yang mengonfirmasi barang diterima: UMKM (ambil sendiri atau diantar pabrik); "kurir" hanya pada pesanan lama */
  receivedBy?: "umkm" | "kurir";
  receivedAt?: string;
  /** waktu diterima dalam milidetik; aturan Firestore menahan "selesai" sampai masa komplain lewat */
  receivedMs?: number;

  /* ---- data dokumen: diisi pabrik, EXIM, atau admin sesuai tahap ---- */
  /** nomor resi (diantar) atau kode pickup (ambil sendiri), diisi pabrik saat status 3 */
  resi?: string;
  /** tanggal stock opname dan stok fisik hasil pemeriksaan, diisi pabrik saat status 2 */
  tglOpname?: string;
  stokFisik?: string;
  refItInventory?: string;
  /** Compliance Lock */
  statusPengeluaran?: PengeluaranStatus;
  /** hasil klasifikasi EXIM, mis. perca pemotongan, sisa bahan baku, produk reject */
  kategoriMaterial?: string;
  dokPengeluaran?: DokRef;
  persetujuanPengeluaran?: string;
  refLaporanFiskal?: string;
  refFakturPajak?: string;
  kodeBilling?: string;
  ntpn?: string;
  dasarFasilitas?: string;
  fiskal?: Partial<Record<FiskalKey, FiskalRow>>;
  catatanExim?: string;
};
