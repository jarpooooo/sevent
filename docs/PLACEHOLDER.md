# Peta placeholder dokumen

Tiga template ada di `public/templates/` (.docx, tanda `{{...}}`, perulangan `{{#items}} ... {{/items}}`).
Nilainya disusun di `app/lib/documents/context.ts`, diisi ke template oleh `app/lib/documents/render.ts`
(docxtemplater di browser), dan diunduh lewat `DokumenMenu` (`app/features/dokumen/`).

## Aturan isi

- **Tidak ada angka karangan.** NPWP, HS Code, nomor izin, nomor dokumen, tarif, dan nominal pajak hanya dari data yang diisi pengguna.
- Data yang harus diisi pihak tertentu tertulis **"Menunggu: <apa>, diisi <siapa>"**.
- Nilai fiskal yang belum dipastikan EXIM tertulis **"Belum diverifikasi"**. Itu **bukan Rp0**.
- Angka stok dan harga adalah contoh demo. Dokumen adalah rancangan internal dan perlu divalidasi EXIM pabrik sebelum dipakai di transaksi nyata.
- Platform hanya mencatat referensi. Tidak menerbitkan kode billing, NTPN, atau Faktur Pajak, dan tidak menggantikan Bea Cukai.

## Akses

| Dokumen | UMKM | Pabrik | EXIM | Admin |
|---|---|---|---|---|
| Invoice komersial | ya | ya | ya | ya |
| Laporan pendukung kepabeanan | tidak | ya | ya | ya |
| Rekonsiliasi fiskal dan stok | tidak | ya | ya | ya |

## Invoice komersial (`invoice-komersial.docx`)

| Placeholder | Sumber | Bila kosong |
|---|---|---|
| `nomor_invoice` | `INV-` + id pesanan | selalu ada |
| `tanggal_invoice`, `nomor_pesanan` | `Order.createdAt`, `Order.id` | selalu ada |
| `referensi_pembayaran` | `Order.va`, `Order.paidAt` | Menunggu: referensi PJP |
| `penjual_nama/alamat/kontak` | Profil pabrik: `business`, `address`+`kota`+`provinsi`, `phone`+`email` | Menunggu: nama/alamat/kontak pabrik |
| `penjual_npwp` | Profil pabrik: `npwp` | Menunggu: NPWP pabrik |
| `penjual_nib` | Profil pabrik: `nib` | Menunggu: NIB pabrik |
| `pembeli_nama/alamat/kontak` | `Order.buyer` (cadangan: profil UMKM) | Menunggu: ... |
| `pembeli_npwp`, `pembeli_nib` | `Order.buyer.npwp/nib` (opsional, "jika relevan") | Tidak diisi |
| `items` (`no, uraian, kode_lot, jumlah, satuan, harga_satuan, nilai`) | Lot, `Order.qty`, `Order.price` | selalu ada |
| `subtotal` | qty x harga | selalu ada |
| `biaya_kirim` | diantar pabrik: "Gratis, diantar pabrik"; ambil sendiri: 0 (tanpa pilihan kurir) | |
| `potongan` | 0 (belum ada mekanisme potongan) | |
| `ppn` | belum ada sumber pajak | **Belum diverifikasi** |
| `total_tagihan` | subtotal, dengan catatan pajak belum diverifikasi | |
| `status_bayar` | `Order.status` >= 1 | Menunggu pembayaran |
| `metode_distribusi`, `alamat_kirim` | `Order.pickup`, `Order.courier`, `Order.address` | |
| `nomor_resi` | `Order.resi` (pabrik) | Menunggu: nomor resi / kode pickup |
| `metode_bayar` | Virtual account lewat PJP | |
| `ref_faktur_pajak` | `Order.refFakturPajak` (EXIM) | Belum diverifikasi |
| `ref_dokumen_pabean` | `Order.dokPengeluaran` (EXIM) | Belum diverifikasi |
| `ttd_penyiap_nama` | Profil admin: `person` | Sistem Kainara |
| `ttd_penjual_nama/jabatan` | Profil pabrik: `person`, `jabatan` | Menunggu: ... |

## Laporan pendukung kepabeanan (`laporan-pendukung-kepabeanan.docx`)

| Placeholder | Sumber | Bila kosong |
|---|---|---|
| `nomor_laporan`, `tanggal_laporan`, `nomor_invoice`, `nomor_pesanan` | `LPK-` + id, tanggal unduh | selalu ada |
| `pengusaha_nama/alamat` | Profil pabrik | Menunggu |
| `pengusaha_npwp_nib` | Profil pabrik: `npwp`, `nib` | Menunggu per bagian |
| `nomor_izin_kb`, `kantor_pabean` | Profil pabrik: `pabrik.nomorIzinKB`, `pabrik.kantorPabean` | Menunggu, diisi pabrik (wajib KB); atau "Tidak berlaku (bukan Kawasan Berikat)" bila non-KB |
| `penerima_nama/alamat/identitas` | `Order.buyer`, `Order.address` | Menunggu |
| `uraian_kode_lot`, `jumlah_satuan`, `nilai_barang` | Lot, `Order` | selalu ada |
| `kategori` | `Order.kategoriMaterial` (EXIM); tanpa itu, usulan dari kategori lot (Cutting offcuts, Perca = Perca pemotongan; Sisa gulungan = Sisa bahan baku) | Usulan: ..., menunggu konfirmasi EXIM |
| `komposisi_asal` | `Lot.spec.komposisi` + `LotCustoms.asalBahan` | Menunggu: asal bahan |
| `hs_code_negara` | `LotCustoms.hsCode`, `negaraAsal` (kosong dan asal bahan domestik: Indonesia) | Menunggu |
| `berat` | berat bersih = qty; `LotCustoms.beratKotor` | Menunggu: berat kotor |
| `kemasan` | `LotCustoms.kemasanJenis`, `kemasanJumlah` | Menunggu |
| `dok_pemasukan` | `LotCustoms.dokPemasukan` | Menunggu |
| `dok_pengeluaran`, `persetujuan_pengeluaran` | `Order.dokPengeluaran`, `persetujuanPengeluaran` (EXIM) | Menunggu |
| `ref_laporan_fiskal` | `Order.refLaporanFiskal`; bawaan: nomor lembar rekonsiliasi `LPK-<pesanan>` | LPK-... |
| `cb_draf`, `cb_verifikasi`, `cb_dokumen`, `cb_ditahan`, `cb_terpenuhi` | `Order.statusPengeluaran` (Compliance Lock) | satu kotak terisi |
| `ttd_penyiap_nama` | Profil pabrik: `person` | Menunggu |
| `ttd_exim_nama/jabatan` | Profil EXIM: `person`, `jabatan` | Menunggu |

## Rekonsiliasi fiskal dan stok (`rekonsiliasi-fiskal-stok.docx`)

| Placeholder | Sumber | Bila kosong |
|---|---|---|
| `nomor_laporan`, `periode`, `nomor_invoice_order`, `kode_lot`, `perusahaan_nama`, `tanggal_rekon` | pesanan, profil pabrik | |
| `pabean_*`, `bm_*`, `ppn_impor_*`, `pph22_*`, `ppnbm_*`, `cukai_*`, `ppn_dom_*` (`dasar`, `tarif`, `nominal`) | `Order.fiskal[...]` (EXIM) | Belum diverifikasi, bukan Rp0 |
| `pabean_dasar` (status belum) | nilai transaksi pesanan, ditandai "usulan, belum diverifikasi"; tarif dan nominal tetap "Belum diverifikasi" | |
| | status "Dikecualikan": dasar hukum dicatat, tarif dan nominal "-" | |
| | status "Tidak berlaku": "Tidak berlaku" | |
| `dasar_fasilitas`, `ref_faktur_pajak`, `kode_billing`, `ntpn` | `Order` (EXIM) | Belum diverifikasi |
| `saldo_awal` | `Lot.stock` (contoh demo) | |
| `masuk`, `penyesuaian` | 0 (tidak ada pemasukan atau koreksi tercatat) | |
| `keluar` | qty bila status >= Dikirim/siap diambil, selain itu 0 | |
| `saldo_akhir` | awal + masuk - keluar +/- penyesuaian | |
| `stok_fisik`, `tgl_opname`, `ref_it_inventory` | `Order.stokFisik`, `tglOpname`, `refItInventory` (pabrik) | Menunggu |
| `selisih` | stok fisik - saldo akhir | Menunggu bila stok fisik belum diisi |
| `rencana_keluar`, `proyeksi_saldo` | qty yang belum keluar, saldo akhir - rencana | |
| `catatan_status` | status pengeluaran dan selisih | |
| `lamp_*` | kelengkapan lampiran dari data di atas | Menunggu |
| `ttd_penyiap_nama` | Profil pabrik | Menunggu |
| `ttd_exim_nama` | Profil EXIM | Menunggu |
| `ttd_setuju_nama` | Profil admin | Menunggu |

## Siapa mengisi apa

| Data | Diisi | Tempat |
|---|---|---|
| NPWP, NIB, status Kawasan Berikat, nomor izin KB dan kantor pabean (wajib KB, opsional non-KB), rekening, jabatan | Pabrik | Profil |
| NPWP (opsional), NIB, alamat kirim | UMKM | Profil |
| Nama dan jabatan penanda tangan | Pabrik, EXIM, admin | Profil masing-masing |
| HS Code, negara asal, asal bahan, kemasan, berat kotor, dokumen pemasukan | Pabrik, dikonfirmasi EXIM | Detail pesanan masuk, Panel EXIM |
| Stock opname, stok fisik, IT Inventory, resi atau kode pickup | Pabrik | Detail pesanan masuk |
| Klasifikasi, dokumen pengeluaran, persetujuan, status fiskal, kode billing, NTPN | EXIM | Panel EXIM, Periksa pesanan |
| Status "Persyaratan terpenuhi" | **hanya EXIM**, dan hanya bila semua komponen fiskal sudah ditentukan | Panel EXIM |

## Nota dan tiket untuk Pengguna (pembeli produk dan workshop UMKM)

Template: `nota-produk.docx`, `nota-workshop.docx`, `tiket-workshop.docx`. Nilainya disusun di `app/lib/documents/context.ts`
(`notaProdukContext`, `notaWorkshopContext`, `tiketContext`) dari satu pembelian (`PembelianInput`, diisi `features/dokumen/pembelian.ts`
dari tagihan `usePayable` dan data workshop). Hanya pemilik pembelian yang bisa membukanya.

- **Tinjauan langsung:** tombol Tiket dan Nota di Pembelian saya, tombol Lihat tiket di halaman berhasil, dan notifikasi membuka
  `/dokumen?id=<kode atau nomor>&jenis=tiket-workshop|nota-workshop|nota-produk`: pratinjau dengan zoom, Unduh DOCX, dan Unduh PDF.
- **Nota:** nomor nota = nomor invoice halaman bayar; biaya platform untuk pembeli selalu 0 (komisi 5% dipotong dari UMKM);
  waktu bayar "Belum dibayar" bila belum lunas (nota hanya terbit setelah lunas).
- **Workshop gratis:** hanya tiket, tanpa nota (tidak ada pembayaran); harga tertulis "Gratis".
- **Catatan demo:** `catatan_demo` selalu berisi pernyataan data contoh. Isian kosong tertulis "-".

## Invoice penjualan dan daftar peserta untuk UMKM

Template: `invoice-usaha-produk.docx`, `invoice-usaha-workshop.docx`, `daftar-peserta-workshop.docx`. Nilainya dari `invoiceUsahaContext` dan
`daftarPesertaContext` di `app/lib/documents/context.ts`. Semuanya hanya untuk UMKM pemilik usaha, dan semuanya dipratinjau dulu sebelum diunduh.

- **Invoice penjualan:** dibuka dari Pendapatan, detail transaksi (`/pendapatan/detail?jenis=produk|workshop&id=...`). Memakai data yang sama dengan nota
  pembeli, ditambah `persen_komisi` (5%), `total_omzet`, `total_komisi`, `total_bersih`. Bukan faktur pajak.
- **Daftar peserta:** tombol "Pratinjau daftar peserta" di halaman Peserta workshop, membuka `/dokumen?id=<workshop>&jenis=daftar-peserta`.
  Isinya tiket yang memakai kuota (selain dibatalkan), urut waktu daftar. Peserta yang belum membayar tetap tercantum, dengan catatan bahwa mereka belum dianggap hadir.
  Kolom tanda tangan diisi tangan di lokasi.

## Laporan otomatis di panel Admin

Di halaman detail UMKM, pabrik, dan Pengguna (panel Admin) ada kartu laporan: pilih sumber/kategori dan periode, klik **Buat laporan**, lalu periksa pratinjaunya
(zoom, **Cetak**, Unduh PDF, Unduh DOCX). Laporan disusun otomatis dari transaksi.

| Detail | Laporan | Template | Komisi |
|---|---|---|---|
| UMKM | Laporan penghasilan (workshop dan produk) | `penghasilan-*.docx` | 5% dari penjualan |
| Pabrik | Laporan pendapatan (lot Grade A-B) | `laporan-pendapatan-pabrik.docx` (turunan `penghasilan-semua-sumber-semua-periode.docx`) | potongan marketplace 2% di setiap penjualan |
| Pengguna | Laporan belanja (tiket dan produk dibayar) | `laporan-belanja-pengguna.docx` (turunan template penghasilan) | 0 untuk pembeli |

- Akun demo memakai transaksi di browser ini. Akun contoh demo memakai data yang dibangkitkan otomatis dan deterministik dari id akun (`app/features/admin/contoh.ts`), selalu berlabel contoh demo.
- Material Connect (Grade C dan D) gratis: tidak masuk omzet atau potongan marketplace pabrik, hanya disebut di catatan laporan.
- Penyusun laporan pabrik: `app/lib/documents/pendapatanPabrik.ts`. Bukan dokumen pajak.
