import type { DokRef, FiskalKey, FiskalRow, Lot, LotCustoms, Order, PengeluaranStatus } from "../domain/types";
import { lockOf } from "../domain/lock";
import { PENGELUARAN_LABEL } from "../domain/types";
import { UMKM_COMMISSION_RATE, umkmCommission } from "../domain/commerce";
import { TICKET_STATUS_LABEL, type Workshop, type WorkshopTicket } from "../domain/workshop";
import { num, rupiah, waktu } from "../format";
import { dataSuratJalan, nomorKirim, nomorSuratJalan } from "./suratjalan";
import { PAY_NOTE } from "../pay-note";
import type { DocKind } from "./specs";

/**
 * Menyusun nilai untuk placeholder template (lihat docs/PLACEHOLDER.md).
 *
 * Aturan isi:
 *  - Data yang belum ada tidak pernah dikarang. Ditulis "Menunggu: <apa>" (data yang harus diisi pihak tertentu)
 *    atau "Belum diverifikasi" (nilai fiskal yang belum dipastikan EXIM).
 *  - "Belum diverifikasi" TIDAK sama dengan Rp0. Nominal pajak tidak pernah diisi 0 bila belum diketahui.
 *  - Angka contoh demo (stok, harga) ikut dari data demo; dokumen ini rancangan internal dan belum
 *    divalidasi EXIM pabrik sebelum dipakai di transaksi nyata.
 */

/** Profil yang dibutuhkan dokumen; subset dari `Profil` supaya lib ini tidak bergantung pada fitur akun. */
export type PartyProfile = {
  person: string;
  business: string;
  phone: string;
  address: string;
  nib: string;
  email?: string;
  jabatan?: string;
  npwp?: string;
  kota?: string;
  provinsi?: string;
  pabrik?: { kawasanBerikat?: boolean; nomorIzinKB: string; kantorPabean: string; eximNama?: string; eximJabatan?: string };
};

export type DocInput = {
  order: Order;
  lot?: Lot;
  /** pabrik penjual */
  seller: PartyProfile;
  /** profil UMKM pembeli (cadangan bila pesanan tidak menyimpan data pembeli) */
  buyer: PartyProfile | null;
  customs: LotCustoms;
  exim: PartyProfile | null;
  admin: PartyProfile | null;
  now: Date;
};

export const P = (what: string) => `Menunggu: ${what}`;
export const BELUM = "Belum diverifikasi";

const filled = (v?: string | null) => (v ?? "").trim();
const tanggal = (d: Date | string) =>
  new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const bulan = (d: Date | string) => new Date(d).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
const dokText = (d?: DokRef) => {
  if (!d) return "";
  const parts = [filled(d.jenis), filled(d.nomor), d.tanggal ? tanggal(d.tanggal) : ""].filter(Boolean);
  return parts.join(", ");
};
/** Alamat lengkap; kota dan provinsi tidak diulang bila sudah tertulis di alamat. */
const joinAlamat = (p: PartyProfile) => {
  const base = filled(p.address);
  const extra = [filled(p.kota), filled(p.provinsi)].filter((x) => x && !base.toLowerCase().includes(x.toLowerCase()));
  return [base, ...extra].filter(Boolean).join(", ");
};
const kontak = (p: { phone: string; email?: string }) => [filled(p.phone), filled(p.email)].filter(Boolean).join(", ");

const KATEGORI_USUL: Record<string, string> = { "Sisa potongan": "Perca pemotongan", "Perca campuran": "Perca pemotongan", "Sisa gulungan": "Sisa bahan baku", "Kain cacat": "Produk reject" };
const kategoriUsulan = (lot?: Lot) => (lot ? (KATEGORI_USUL[lot.category] ?? "") : "");

export const invoiceNo = (o: Order) => `INV-${o.id}`;
export const laporanNo = (o: Order) => `LPK-${o.id}`;

const unitPrice = (o: Order) => o.price;
const subtotal = (o: Order) => o.qty * o.price;

/** Bagian pembeli dari pesanan, dilengkapi profil UMKM bila pesanan lama tidak menyimpannya. */
function buyerOf(i: DocInput) {
  const b = i.order.buyer;
  const p = i.buyer;
  return {
    nama: filled(b?.business) || filled(p?.business),
    person: filled(b?.person) || filled(p?.person),
    phone: filled(b?.phone) || filled(p?.phone),
    email: filled(b?.email) || filled(p?.email),
    npwp: filled(b?.npwp) || filled(p?.npwp),
    nib: filled(b?.nib) || filled(p?.nib),
    alamatUsaha: filled(b?.alamatUsaha) || (p ? joinAlamat(p) : ""),
  };
}

function checkbox(status: PengeluaranStatus | undefined) {
  const s = status ?? "draf";
  const c = (k: PengeluaranStatus) => (s === k ? "☒" : "☐");
  return {
    cb_draf: c("draf"),
    cb_verifikasi: c("verifikasi"),
    cb_dokumen: c("dokumen"),
    cb_ditahan: c("ditahan"),
    cb_terpenuhi: c("terpenuhi"),
  };
}

function fiskalRow(r: FiskalRow | undefined) {
  const s = r?.status ?? "belum";
  if (s === "berlaku") {
    return {
      dasar: filled(r?.dasar) || P("dasar pengenaan"),
      tarif: filled(r?.tarif) || P("tarif"),
      nominal: filled(r?.nominal) || P("nominal"),
    };
  }
  if (s === "dikecualikan") return { dasar: `Dikecualikan. ${filled(r?.dasar) || P("dasar hukum pengecualian")}`, tarif: "-", nominal: "-" };
  if (s === "tidakBerlaku") return { dasar: "Tidak berlaku", tarif: "-", nominal: "-" };
  // belum diverifikasi: bukan nihil
  return { dasar: BELUM, tarif: BELUM, nominal: `${BELUM}, bukan Rp0` };
}

/** Konteks invoice komersial. */
export function invoiceContext(i: DocInput) {
  const { order: o, seller: s, lot } = i;
  const b = buyerOf(i);
  const kirim = o.pickup === "kirim";
  const dibayar = o.status >= 1;
  return {
    nomor_invoice: invoiceNo(o),
    tanggal_invoice: tanggal(o.createdAt),
    nomor_pesanan: o.id,
    referensi_pembayaran: o.payMethod
      ? `${o.payMethod}${o.payRef ? `, ${o.payRef}` : ""}${o.paidAt ? `, dibayar ${tanggal(o.paidAt)}` : ""}`
      : o.cancelledAt ? "Dibatalkan, tidak dibayar" : o.status === 0 ? "Menunggu pembayaran" : P("referensi pembayaran"),

    penjual_nama: filled(s.business) || P("nama pabrik"),
    penjual_alamat: joinAlamat(s) || P("alamat pabrik"),
    penjual_npwp: filled(s.npwp) || P("NPWP pabrik"),
    penjual_nib: filled(s.nib) || P("NIB pabrik"),
    penjual_kontak: kontak(s) || P("kontak pabrik"),

    pembeli_nama: b.nama || b.person || P("nama usaha pembeli"),
    pembeli_alamat: b.alamatUsaha || o.address || P("alamat usaha pembeli"),
    pembeli_npwp: b.npwp || "Tidak diisi",
    pembeli_nib: b.nib || "Tidak diisi",
    pembeli_kontak: kontak({ phone: b.phone, email: b.email }) || P("kontak pembeli"),

    items: [
      {
        no: "1",
        uraian: lot?.title ?? o.title,
        kode_lot: o.code,
        jumlah: num(o.qty),
        satuan: o.unit,
        harga_satuan: num(unitPrice(o)),
        nilai: num(subtotal(o)),
      },
    ],

    subtotal: num(subtotal(o)),
    biaya_kirim: kirim ? "Gratis, diantar pabrik" : "0",
    potongan: "0",
    // pajak yang belum dipastikan tidak boleh ditulis nihil
    ppn: BELUM,
    total_tagihan: `${num(subtotal(o))} (belum termasuk pajak yang belum diverifikasi)`,
    status_bayar: dibayar ? "Lunas, pembayaran dikonfirmasi Midtrans" : "Menunggu pembayaran",

    metode_distribusi: kirim ? "Diantar pabrik, gratis" : "Ambil sendiri di pabrik",
    nomor_resi: filled(o.resi) || P(kirim ? "nomor surat jalan, diisi pabrik saat mengantar" : "kode pickup, diisi pabrik saat siap diambil"),
    alamat_kirim: kirim ? filled(o.address) || P("alamat kirim") : "Diambil di lokasi pabrik",
    metode_bayar: o.payMethod ?? "Belum dibayar",
    ref_faktur_pajak: filled(o.refFakturPajak) || BELUM,
    ref_dokumen_pabean: dokText(o.dokPengeluaran) || BELUM,

    ttd_penyiap_nama: filled(i.admin?.person) || "Sistem Kainara",
    ttd_penjual_nama: filled(s.person) || P("nama penanda tangan pabrik"),
    ttd_penjual_jabatan: filled(s.jabatan) || P("jabatan penanda tangan"),
  };
}

/** Konteks laporan pendukung kepabeanan. */
export function laporanContext(i: DocInput) {
  const { order: o, seller: s, lot, customs: c } = i;
  const b = buyerOf(i);
  const kirim = o.pickup === "kirim";
  const idPenerima = [b.npwp && `NPWP ${b.npwp}`, b.nib && `NIB ${b.nib}`].filter(Boolean).join(", ");
  const kemasan = [filled(c.kemasanJenis), filled(c.kemasanJumlah)].filter(Boolean).join(", ");
  const asal = c.asalBahan ? (c.asalBahan === "impor" ? "impor" : "domestik") : "";
  const isKb = s.pabrik?.kawasanBerikat ?? Boolean(filled(s.pabrik?.nomorIzinKB));
  return {
    nomor_laporan: laporanNo(o),
    tanggal_laporan: tanggal(i.now),
    nomor_invoice: invoiceNo(o),
    nomor_pesanan: o.id,

    pengusaha_nama: filled(s.business) || P("nama pabrik"),
    pengusaha_alamat: joinAlamat(s) || P("alamat pabrik"),
    pengusaha_npwp_nib: `${filled(s.npwp) ? `NPWP ${filled(s.npwp)}` : P("NPWP pabrik")} / ${filled(s.nib) ? `NIB ${filled(s.nib)}` : P("NIB pabrik")}`,
    nomor_izin_kb: filled(s.pabrik?.nomorIzinKB) || (isKb ? P("nomor izin Kawasan Berikat, diisi pabrik") : "Tidak berlaku (bukan Kawasan Berikat)"),
    kantor_pabean: filled(s.pabrik?.kantorPabean) || (isKb ? P("kantor pabean pengawas, diisi pabrik") : "Tidak berlaku (bukan Kawasan Berikat)"),
    penerima_nama: b.nama || b.person || P("nama penerima"),
    penerima_alamat: kirim ? filled(o.address) || b.alamatUsaha || P("alamat penerima") : "Diambil sendiri di lokasi pabrik",
    penerima_identitas: idPenerima || "Tidak dipersyaratkan atau belum diisi",

    uraian_kode_lot: `${lot?.title ?? o.title} / ${o.code}`,
    kategori:
      filled(o.kategoriMaterial) ||
      (kategoriUsulan(lot) ? `Usulan: ${kategoriUsulan(lot)}, menunggu konfirmasi EXIM` : P("klasifikasi EXIM (perca pemotongan, sisa bahan baku, atau produk reject)")),
    komposisi_asal: `${lot?.spec.komposisi ?? "-"}; asal bahan: ${asal || P("impor atau domestik, diisi pabrik")}`,
    hs_code_negara: `${filled(c.hsCode) || P("HS Code, diisi pabrik dan dikonfirmasi EXIM")} / ${filled(c.negaraAsal) || (c.asalBahan === "domestik" ? "Indonesia" : P("negara asal"))}`,
    jumlah_satuan: `${num(o.qty)} ${o.unit}`,
    berat: `${num(o.qty)} ${o.unit} / ${filled(c.beratKotor) ? `${c.beratKotor} ${o.unit}` : P("berat kotor, diisi pabrik")}`,
    kemasan: kemasan || P("jenis dan jumlah kemasan, diisi pabrik"),
    nilai_barang: `${rupiah(subtotal(o))} (IDR)`,

    dok_pemasukan: dokText(c.dokPemasukan) || P("dokumen pemasukan, diisi pabrik"),
    dok_pengeluaran: dokText(o.dokPengeluaran) || P("dokumen pengeluaran, diisi EXIM"),
    persetujuan_pengeluaran: filled(o.persetujuanPengeluaran) || P("referensi persetujuan pengeluaran, diisi EXIM"),
    // lembar rekonsiliasi Kainara untuk pesanan ini; EXIM boleh menggantinya dengan referensi lain
    ref_laporan_fiskal: filled(o.refLaporanFiskal) || `${laporanNo(o)} (lembar rekonsiliasi fiskal dan stok)`,
    ...checkbox(lockOf(o)),

    ttd_penyiap_nama: filled(s.person) || P("nama penyiap"),
    ttd_exim_nama: filled(i.exim?.person) || P("nama EXIM"),
    ttd_exim_jabatan: filled(i.exim?.jabatan) || P("jabatan EXIM"),
  };
}

/** Konteks lembar rekonsiliasi fiskal dan stok. */
export function rekonContext(i: DocInput) {
  const { order: o, seller: s, lot, customs: c } = i;
  const keluar = o.status >= 3 ? o.qty : 0; // keluar aktual baru terjadi saat barang dikirim atau diambil
  const awal = lot?.stock ?? 0;
  const akhir = awal - keluar;
  const fisikStr = filled(o.stokFisik);
  const fisik = fisikStr === "" || Number.isNaN(Number(fisikStr)) ? null : Number(fisikStr);
  const selisih = fisik === null ? null : fisik - akhir;
  const rencana = o.status < 3 ? o.qty : 0;
  const fiskal = o.fiskal ?? {};
  const row = (k: FiskalKey) => fiskalRow(fiskal[k]);
  // dasar nilai pabean: nilai transaksi pesanan (hanya angka dasar); tarif dan nominal tetap menunggu EXIM
  const pabeanRaw = row("pabean");
  const pabean = fiskal.pabean?.status === undefined || fiskal.pabean.status === "belum"
    ? { ...pabeanRaw, dasar: `${filled(fiskal.pabean?.dasar) || `Nilai transaksi ${rupiah(subtotal(o))}`} (usulan, belum diverifikasi)` }
    : pabeanRaw;
  const bm = row("bm");
  const ppnImpor = row("ppnImpor");
  const pph22 = row("pph22");
  const ppnbm = row("ppnbm");
  const cukai = row("cukai");
  const ppnDom = row("ppnDom");
  const catatan =
    selisih === null
      ? `Status pengeluaran: ${PENGELUARAN_LABEL[lockOf(o)]}. Stok fisik belum diisi pabrik; selisih belum bisa dihitung.`
      : selisih === 0
        ? `Status pengeluaran: ${PENGELUARAN_LABEL[lockOf(o)]}. Stok fisik sesuai catatan sistem.`
        : `Status pengeluaran: ${PENGELUARAN_LABEL[lockOf(o)]}. Ada selisih ${num(selisih)} ${o.unit} antara stok fisik dan catatan sistem; perlu penjelasan sebelum pengeluaran.`;
  return {
    nomor_laporan: laporanNo(o),
    periode: bulan(o.createdAt),
    nomor_invoice_order: `${invoiceNo(o)} / ${o.id}`,
    kode_lot: o.code,
    perusahaan_nama: filled(s.business) || P("nama pabrik"),
    tanggal_rekon: tanggal(i.now),

    pabean_dasar: pabean.dasar,
    pabean_tarif: pabean.tarif,
    pabean_nominal: pabean.nominal,
    bm_dasar: bm.dasar,
    bm_tarif: bm.tarif,
    bm_nominal: bm.nominal,
    ppn_impor_dasar: ppnImpor.dasar,
    ppn_impor_tarif: ppnImpor.tarif,
    ppn_impor_nominal: ppnImpor.nominal,
    pph22_dasar: pph22.dasar,
    pph22_tarif: pph22.tarif,
    pph22_nominal: pph22.nominal,
    ppnbm_dasar: ppnbm.dasar,
    ppnbm_tarif: ppnbm.tarif,
    ppnbm_nominal: ppnbm.nominal,
    cukai_dasar: cukai.dasar,
    cukai_tarif: cukai.tarif,
    cukai_nominal: cukai.nominal,
    ppn_dom_dasar: ppnDom.dasar,
    ppn_dom_tarif: ppnDom.tarif,
    ppn_dom_nominal: ppnDom.nominal,
    dasar_fasilitas: filled(o.dasarFasilitas) || BELUM,
    ref_faktur_pajak: filled(o.refFakturPajak) || BELUM,
    kode_billing: filled(o.kodeBilling) || BELUM,
    ntpn: filled(o.ntpn) || BELUM,

    saldo_awal: num(awal),
    masuk: "0",
    keluar: num(keluar),
    penyesuaian: "0",
    saldo_akhir: num(akhir),
    stok_fisik: fisik === null ? P("stok fisik hasil opname, diisi pabrik") : num(fisik),
    selisih: selisih === null ? P("hitung setelah stok fisik diisi") : num(selisih),
    satuan: o.unit,
    rencana_keluar: num(rencana),
    proyeksi_saldo: num(akhir - rencana),
    tgl_opname: o.tglOpname ? tanggal(o.tglOpname) : P("tanggal stock opname, diisi pabrik"),
    ref_it_inventory: filled(o.refItInventory) || P("referensi IT Inventory, diisi pabrik"),
    catatan_status: catatan,

    lamp_invoice: `Invoice ${invoiceNo(o)} tersedia`,
    lamp_pemasukan: dokText(c.dokPemasukan) || P("dokumen pemasukan"),
    lamp_pabean: [dokText(o.dokPengeluaran), filled(o.persetujuanPengeluaran)].filter(Boolean).join("; ") || P("dokumen pabean dan persetujuan"),
    lamp_pelunasan: filled(o.ntpn) || "Belum diverifikasi, atau tidak berlaku bila dikecualikan",
    lamp_timbang: o.tglOpname ? `Stock opname ${tanggal(o.tglOpname)}, kode lot ${o.code}` : P("bukti timbang dan stock opname"),

    ttd_penyiap_nama: filled(s.person) || P("nama penyiap"),
    ttd_exim_nama: filled(i.exim?.person) || P("nama EXIM"),
    ttd_setuju_nama: filled(i.admin?.person) || P("nama penyetuju"),
  };
}

/** Konteks surat jalan. Data pengangkutan yang tidak ada di sistem diturunkan dari nomor pesanan (lihat suratjalan.ts). */
export function suratJalanContext(i: DocInput) {
  const { order: o, seller: s, lot, customs: c } = i;
  const b = buyerOf(i);
  const kirim = o.pickup === "kirim";
  const isKb = s.pabrik?.kawasanBerikat ?? Boolean(filled(s.pabrik?.nomorIzinKB));
  const d = dataSuratJalan(o, { lot, provinsi: filled(s.provinsi) || lot?.province, penerima: b.person || b.nama });
  const jenisKemasan = filled(c.kemasanJenis) || d.kemasanBawaan.jenis;
  const jumlahKemasan = filled(c.kemasanJumlah) || String(d.kemasanBawaan.jumlah);
  const beratKotor = filled(c.beratKotor) ? Number(c.beratKotor.replace(",", ".")) : d.beratKotorBawaan;
  const kemasan = `${jumlahKemasan} ${jenisKemasan}`;
  const tglMuat = new Date(d.muat);
  return {
    nomor_surat_jalan: nomorSuratJalan(o),
    tanggal_kirim: tanggal(d.muat),
    nomor_pesanan: o.id,
    nomor_invoice: invoiceNo(o),

    pengirim_nama: filled(s.business) || P("nama pabrik"),
    pengirim_alamat: joinAlamat(s) || P("alamat pabrik"),
    pengirim_nib: filled(s.nib) || P("NIB pabrik"),
    pengirim_status_kb: isKb ? "Kawasan Berikat" : "Bukan Kawasan Berikat",
    pengirim_kontak: kontak(s) || P("kontak pabrik"),
    penerima_nama: b.nama || b.person || P("nama usaha penerima"),
    penerima_alamat: kirim ? filled(o.address) || b.alamatUsaha || P("alamat penerima") : "Diambil sendiri di lokasi pabrik",
    penerima_pic: b.person || b.nama || P("nama penerima"),
    penerima_nib: b.nib || "Tidak diisi",
    penerima_kontak: kontak({ phone: b.phone, email: b.email }) || P("kontak penerima"),

    items: [
      {
        no: "1",
        uraian: lot?.title ?? o.title,
        kode_lot: o.code,
        material: lot?.material ?? "-",
        grade: lot?.grade ?? "-",
        jumlah: num(o.qty),
        satuan: o.unit,
        kemasan,
        berat_kg: num(beratKotor),
      },
    ],
    total_kemasan: kemasan,
    total_berat_kg: num(beratKotor),

    metode_distribusi: kirim ? "Diantar pabrik, gratis" : "Ambil sendiri di pabrik",
    ekspedisi_nama: kirim ? d.armadaNama(filled(s.business)) : "Diambil penerima",
    nomor_resi: filled(o.resi) || nomorKirim(o),
    jenis_kendaraan: d.kendaraan.jenis,
    nomor_polisi: d.kendaraan.pelat,
    pengemudi_nama: d.kendaraan.pengemudi,
    waktu_muat: waktu(d.muat),
    perkiraan_tiba: kirim ? waktu(d.tiba) : "Sesuai jadwal pengambilan penerima",
    penanggung_ongkir: kirim ? "Ditanggung pabrik, gratis untuk penerima" : "Tidak ada ongkos kirim (ambil sendiri)",
    catatan_kirim: `Barang dikemas dalam ${jenisKemasan}. Mohon periksa jumlah dan kondisi saat serah terima.`,

    status_compliance: PENGELUARAN_LABEL[lockOf(o)],
    // nama dan tanggal pemeriksaan hanya tampil bila EXIM sudah menyatakan persyaratan terpenuhi
    exim_nama: lockOf(o) === "terpenuhi" ? filled(i.exim?.person) || d.eximNamaBawaan : "Belum diperiksa EXIM",
    ref_dokumen_pabean: dokText(o.dokPengeluaran) || BELUM,
    tanggal_periksa_exim: lockOf(o) === "terpenuhi" ? tanggal(new Date(tglMuat.getTime() - 24 * 3600 * 1000)) : "Belum diperiksa EXIM",

    ttd_pengirim_nama: filled(s.person) || P("nama penanda tangan pabrik"),
    ttd_pengirim_jabatan: filled(s.jabatan) || P("jabatan penanda tangan"),
  };
}

export function buildContext(kind: DocKind, i: DocInput): Record<string, unknown> {
  return kind === "invoice" ? invoiceContext(i) : kind === "surat-jalan" ? suratJalanContext(i) : kind === "laporan" ? laporanContext(i) : rekonContext(i);
}

/** Nama berkas unduhan, mis. invoice-KN-ABC123.docx */
export const fileNameOf = (prefix: string, o: Order) => `${prefix}-${o.id}.docx`;


/* ------------------------------------------------------------------ */
/* Nota dan tiket untuk Pengguna (pembeli produk dan workshop UMKM)     */
/* ------------------------------------------------------------------ */

/** Satu pembelian Pengguna, bentuk seragam untuk pesanan produk dan tiket workshop. */
export type PembelianInput = {
  sale: "produk" | "workshop";
  /** nomor pesanan (produk) atau kode tiket (workshop) */
  id: string;
  /** nomor nota, sama dengan nomor invoice di halaman bayar */
  nomor: string;
  penjual: string;
  pembeli: { nama: string; email: string; alamat?: string };
  items: { uraian: string; qty: number; satuan: string; harga: number; nilai: number }[];
  total: number;
  /** cara bayar dan referensi dari Midtrans */
  metode?: string;
  ref?: string;
  createdAt: string;
  paidAt?: string;
  statusLabel: string;
  catatan?: string;
  /** hanya workshop */
  acara?: { judul: string; penyelenggara: string; tanggal: string; start: string; end: string; venue: string; address: string; harga: number };
  now: Date;
};

const stamp = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
const ymd = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
// catatan kaki dokumen: penanda mode uji Midtrans (sandbox) atau keterangan produksi
const DEMO_NOTE = PAY_NOTE;

function notaBase(i: PembelianInput) {
  return {
    nomor_nota: i.nomor,
    tanggal_nota: tanggal(i.paidAt ?? i.createdAt),
    penjual_nama: filled(i.penjual) || "-",
    pembeli_nama: filled(i.pembeli.nama) || "-",
    pembeli_email: filled(i.pembeli.email) || "-",
    items: i.items.map((it, n) => ({
      no: String(n + 1),
      uraian: it.uraian,
      jumlah: `${num(it.qty)} ${it.satuan}`,
      harga: num(it.harga),
      nilai: num(it.nilai),
    })),
    // UMKM menanggung komisi platform; pembeli tidak membayar biaya platform
    biaya_platform: "0",
    total_bayar: num(i.total),
    waktu_pesan: stamp(i.createdAt),
    waktu_bayar: i.paidAt ? stamp(i.paidAt) : "Belum dibayar",
    // pembayaran lewat Midtrans: cara bayar sungguhan; nomor VA contoh hanya untuk simulasi
    metode_bayar: filled(i.metode) || "Belum dibayar",
    nomor_va: filled(i.ref) || (i.paidAt ? "-" : "Belum dibayar"),
    status_label: i.statusLabel,
    catatan_pembeli: filled(i.catatan) || "-",
    catatan_demo: DEMO_NOTE,
    tanggal_cetak: tanggal(i.now),
  };
}

export function notaProdukContext(i: PembelianInput) {
  return { ...notaBase(i), nomor_pesanan: i.id, alamat_kirim: filled(i.pembeli.alamat) || "-" };
}

export function notaWorkshopContext(i: PembelianInput) {
  const a = i.acara;
  return {
    ...notaBase(i),
    kode_tiket: i.id,
    jadwal_acara: a ? `${ymd(a.tanggal)}, ${a.start} sampai ${a.end}` : "-",
    lokasi_acara: a ? `${a.venue}, ${a.address}` : "-",
  };
}

export function tiketContext(i: PembelianInput) {
  const a = i.acara;
  return {
    nomor_tiket: i.id,
    status_label: i.statusLabel,
    peserta_nama: filled(i.pembeli.nama) || "-",
    tanggal_cetak: tanggal(i.now),
    workshop_judul: a?.judul ?? "-",
    penyelenggara: a?.penyelenggara ?? i.penjual,
    tanggal_acara: a ? ymd(a.tanggal) : "-",
    jam_acara: a ? `${a.start} sampai ${a.end}` : "-",
    lokasi_nama: a?.venue ?? "-",
    lokasi_alamat: a?.address ?? "-",
    peserta_email: filled(i.pembeli.email) || "-",
    jumlah_tiket: i.items.reduce((n, it) => n + it.qty, 0) ? `${i.items.reduce((n, it) => n + it.qty, 0)} tiket` : "1 tiket",
    harga_tiket: !a || a.harga <= 0 ? "Gratis" : rupiah(a.harga),
    waktu_daftar: stamp(i.createdAt),
    waktu_bayar: !a || a.harga <= 0 ? "Gratis, tanpa pembayaran" : i.paidAt ? stamp(i.paidAt) : "Belum dibayar",
    catatan_peserta: filled(i.catatan) || "-",
    catatan_demo: DEMO_NOTE,
  };
}

export type PembelianKind = "nota-produk" | "nota-workshop" | "tiket-workshop" | "invoice-pembelian-produk" | "invoice-pembelian-workshop";
export const isPembelianKind = (k: string | null): k is PembelianKind =>
  k === "nota-produk" || k === "nota-workshop" || k === "tiket-workshop" || k === "invoice-pembelian-produk" || k === "invoice-pembelian-workshop";

/**
 * Invoice untuk pembeli (template invoice penjualan yang sama dengan UMKM): pembeli tidak dikenai biaya platform,
 * jadi komisi 0 dan jumlah dibayar sama dengan total belanja.
 */
export function invoicePembelianContext(i: PembelianInput) {
  const base = i.sale === "produk" ? notaProdukContext(i) : notaWorkshopContext(i);
  return {
    ...base,
    nomor_invoice: i.nomor,
    tanggal_invoice: base.tanggal_nota,
    persen_komisi: "0%",
    total_omzet: num(i.total),
    total_komisi: "0",
    total_bersih: num(i.total),
  };
}

export function buildPembelianContext(kind: PembelianKind, i: PembelianInput): Record<string, unknown> {
  return kind === "nota-produk"
    ? notaProdukContext(i)
    : kind === "nota-workshop"
      ? notaWorkshopContext(i)
      : kind === "tiket-workshop"
        ? tiketContext(i)
        : invoicePembelianContext(i);
}

/* ------------------------------------------------------------------ */
/* Invoice penjualan dan daftar peserta untuk UMKM penjual              */
/* ------------------------------------------------------------------ */

/** Invoice penjualan: bukti pembayaran pembeli kepada usaha, dengan komisi platform dan pendapatan bersih. */
export function invoiceUsahaContext(i: PembelianInput) {
  const komisi = umkmCommission(i.total);
  const base = i.sale === "produk" ? notaProdukContext(i) : notaWorkshopContext(i);
  return {
    ...base,
    nomor_invoice: i.nomor,
    tanggal_invoice: base.tanggal_nota,
    persen_komisi: `${Math.round(UMKM_COMMISSION_RATE * 100)}%`,
    total_omzet: num(i.total),
    total_komisi: num(komisi),
    total_bersih: num(i.total - komisi),
  };
}

export type DaftarPesertaInput = { workshop: Workshop; tickets: WorkshopTicket[]; now: Date };

/** Daftar peserta satu workshop: tiket yang memakai kuota (selain dibatalkan), urut waktu daftar. */
export function daftarPesertaContext({ workshop: w, tickets, now }: DaftarPesertaInput) {
  const aktif = tickets.filter((t) => t.workshopId === w.id && t.status !== "dibatalkan").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const menunggu = aktif.filter((t) => t.status === "menunggu").length;
  return {
    nomor_daftar: `DP-${w.id.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 14)}`,
    tanggal_cetak: tanggal(now),
    workshop_judul: w.title,
    penyelenggara: w.organizer,
    tanggal_acara: ymd(w.date),
    jam_acara: `${w.start} sampai ${w.end}`,
    lokasi_nama: w.venue,
    lokasi_alamat: w.address,
    kuota: num(w.quota),
    jumlah_peserta: num(aktif.length),
    jumlah_hadir_tercatat: num(aktif.filter((t) => t.status === "dikonfirmasi").length),
    jumlah_menunggu: num(menunggu),
    peserta: aktif.map((t, n) => ({
      no: String(n + 1),
      kode: t.code,
      nama: t.name,
      status: TICKET_STATUS_LABEL[t.status],
      catatan: filled(t.note) || "-",
    })),
    catatan: "",
    catatan_kosong: aktif.length ? "" : "Belum ada peserta terdaftar.",
    catatan_menunggu: menunggu ? `${menunggu} peserta belum membayar. Mereka memakai kuota, tetapi belum boleh dianggap hadir.` : "",
    catatan_demo: DEMO_NOTE,
  };
}
