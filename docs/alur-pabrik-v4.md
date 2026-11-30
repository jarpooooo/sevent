# Kainara V4 — Alur Website Akun Pabrik

> Engineering handoff | 30 November 2026 | Acuan pengembangan akun Pabrik pada website Kainara existing.
>
> Tujuan: mempertahankan penjualan B2B material Grade A–B, menambahkan Material Connection regional untuk Grade C–D, serta menghubungkan transaksi, revenue, notifikasi dan dokumen EXIM. Bukan redesign seluruh aplikasi.

## 1. Keputusan bisnis yang harus dipertahankan

| Jalur | Grade | Penerima | Harga material | Pengiriman | Komisi |
|---|---|---|---|---|---|
| Marketplace | A–B | UMKM terverifikasi | Berbayar | Pickup atau diantar sesuai checkout; ongkir ditampilkan terpisah | 2% nilai material, ditanggung pabrik |
| Material Connection | C–D yang aman dan sesuai kapasitas | UMKM lokal terverifikasi | Rp0 | Pabrik mengirim dan menanggung biaya pengiriman | Rp0 |
| Residual Routing | Residu/tidak layak pemanfaatan langsung | Pengolah yang sesuai | Di luar checkout Kainara | Sesuai penanganan yang berlaku | Tidak dimonetisasi pada MVP |

- Material yang masih bisa dimanfaatkan secara ekonomis oleh pabrik sendiri diprioritaskan untuk reuse internal.
- Grade A–B: fixed price dan harga menurun (Dutch Auction) opsional sesuai fitur existing. Grade C–D tidak masuk marketplace berbayar.
- Grade adalah klasifikasi internal Kainara, bukan penetapan status limbah atau kepabeanan.
- Akun Pabrik tidak membuka katalog produk olahan atau workshop. Fitur tersebut merupakan kewenangan UMKM.
- Pengiriman gratis C–D adalah kebijakan kerja sama Kainara, bukan klaim kewajiban hukum universal. Pelepasan barang tetap diperiksa EXIM jika relevan.

## 2. Struktur navigasi

Pertahankan menu existing pada screenshot: **Lot saya, Pesanan masuk, Pemeriksaan EXIM, Tagihan komisi**, profil dan notifikasi. Tambahkan menu Dashboard/Revenue dan Material Connection; Document Center dapat menjadi subhalaman Pemeriksaan EXIM agar tidak menduplikasi menu.

| Menu | Halaman / fungsi | Perubahan |
|---|---|---|
| Dashboard / Revenue | Ringkasan omzet, komisi, transaksi, grafik, tautan detail | Tambah atau perluas |
| Lot saya | Daftar lot, tambah/edit, detail, fixed price/harga menurun | Pertahankan; publish A–B saja |
| Pesanan masuk | Detail order berbayar, status, pengiriman, invoice | Pertahankan dan sambungkan revenue |
| Material Connection | Cari mitra lokal, profil UMKM, penawaran, permintaan, detail penyaluran | Tambah |
| Pemeriksaan EXIM | Antrean pemeriksaan order A–B dan penyaluran C–D | Pertahankan; tambah tipe Connect |
| Dokumen (subhalaman EXIM) | Preview, cetak/unduh dokumen per transaksi | Pertahankan tiga dokumen; tambah BAST C–D |
| Tagihan komisi | Komisi 2%, riwayat tagihan dan status pembayaran | Pertahankan |
| Profil & verifikasi | Identitas, data pabrik, alamat, pajak/izin, rekening, verifikasi | Pertahankan; sesuaikan bukti khusus pabrik |
| Notifikasi | Pesanan, pembayaran, Connect, EXIM, dokumen, pengiriman | Pertahankan; tambah pemicu baru |

Nama route di bawah ini hanya usulan; gunakan routing dan komponen UI existing bila sudah tersedia.

## 3. Master flow

```mermaid
flowchart TD
    A[Login akun Pabrik] --> B{Akun terverifikasi?}
    B -->|Tidak| C[Lengkapi profil dan ajukan verifikasi]
    C --> D{Admin menyetujui?}
    D -->|Tidak| C
    D -->|Ya| E[Dashboard Pabrik]
    B -->|Ya| E
    E --> F[Lot saya / Marketplace]
    E --> G[Material Connection]
    E --> H[Revenue dan tagihan komisi]
    E --> I[Pemeriksaan EXIM dan dokumen]
    F --> J[Publish material Grade A-B]
    J --> K[UMKM checkout dan membayar]
    K --> L{Pembayaran terkonfirmasi?}
    L -->|Tidak| M[Gagal atau expired - lepas reservasi]
    L -->|Ya| N[Invoice PAID, notifikasi dan omzet]
    N --> H
    N --> O[EXIM check A-B]
    G --> P[Cari UMKM lokal untuk Grade C-D]
    P --> Q{Kedua pihak setuju?}
    Q -->|Tidak| P
    Q -->|Ya| R[Alokasi material dan kapasitas - Rp0]
    R --> O2[EXIM check C-D]
    O --> S{Pelepasan siap?}
    O2 --> S
    I --> S
    S -->|Tidak| T[HOLD - lengkapi syarat]
    T --> S
    S -->|Ya| U[Pengiriman atau serah terima]
    U --> V[Konfirmasi penerimaan aktual]
    V --> W[Rekonsiliasi stok dan dokumen]
    W --> X[Laporan pemanfaatan dari UMKM]
```

## 4. Registrasi, profil dan verifikasi usaha

**Aktor:** Pabrik, Admin, Kainara (sistem).

1. Pabrik registrasi/login dengan role `FACTORY`.
2. Lengkapi enam kelompok profil yang sudah ada: data diri/PIC, tentang pabrik, alamat, pajak dan izin, rekening pencairan, verifikasi usaha.
3. Upload bukti usaha yang sesuai perusahaan industri. Jangan menggunakan label foto kerajinan atau katalog kerajinan pada formulir pabrik.
4. Klik **Kirim pengajuan**. Status menjadi `PENDING_VERIFICATION`.
5. Admin memeriksa dan menyetujui atau meminta revisi dengan alasan. Pabrik menerima notifikasi.
6. Jika disetujui, status `VERIFIED` dan pabrik dapat publish lot, mengirim/menyetujui penawaran Connect, dan bertransaksi.

| Data | Ketentuan implementasi |
|---|---|
| PIC, kontak, email | Wajib; verifikasi email sesuai sistem autentikasi |
| Nama perusahaan, alamat, kabupaten/kota, provinsi | Wajib untuk identitas dan regional matching |
| NIB | Wajib sebagai kebijakan verifikasi mitra pabrik Kainara |
| Bukti usaha | Dokumen legalitas, bukti fasilitas/kegiatan industri |
| Status Kawasan Berikat | Pilihan yang diverifikasi; referensi izin dan kantor pengawas jika relevan |
| NPWP / data pajak | Sesuai status perpajakan; akses terbatas |
| Rekening | Wajib sebelum pencairan nyata; data rahasia |

Status verifikasi: `DRAFT → PENDING_VERIFICATION → VERIFIED` atau `NEEDS_REVISION / REJECTED`. Perubahan data legalitas penting dapat memicu pemeriksaan ulang. Akun belum diverifikasi boleh melihat dashboard dan menyimpan draft, tetapi tidak boleh publish atau menyalurkan material. Admin melakukan verifikasi manual pada MVP; tidak mengklaim integrasi OSS/Bea Cukai.

## 5. Lot saya — penjualan Grade A–B

### 5.1 Push katalog

`Lot saya → Tambah lot → Isi data → Preview → Publish → Katalog UMKM`

| Field | Keterangan |
|---|---|
| `lot_id`, nama, kategori | End-of-Roll, Premium Cutting Offcuts, Minor Defective Fabric; surplus/deadstock hanya jika tidak dibutuhkan lagi |
| `grade`, jenis kain, komposisi | A atau B; komposisi sesuai informasi pemasok |
| Foto, ukuran, kondisi | Foto representatif, cacat, bagian layak pakai |
| `weight_kg`, `moq_kg`, lokasi | Berat tersedia, minimal pembelian, wilayah pengiriman |
| Asal material, referensi dokumen | Data untuk pemeriksaan EXIM; informasi sensitif tidak ditampilkan publik |
| Harga dan mode | Fixed price atau descending price existing; floor price dan jadwal jika dipilih |
| Aturan penjualan | Kuota, periode prioritas UMKM, cakupan regional/nasional sesuai fitur existing |

Backend memvalidasi owner, status verifikasi, grade, harga, MOQ, stok, dan status kelayakan penawaran. Jika grade C–D, tolak publish berbayar dan arahkan ke Material Connection. Jika material tidak aman atau status pelepasan tidak jelas, tahan untuk pemeriksaan. Status lot: `DRAFT → PUBLISHED → PAUSED / SOLD_OUT / ARCHIVED`.

### 5.2 Order dan pembayaran

```mermaid
flowchart TD
    A[UMKM memilih lot dan jumlah kg] --> B{Stok MOQ kuota harga valid?}
    B -->|Tidak| C[Tolak checkout / revisi jumlah]
    B -->|Ya| D[Reserve stok dan snapshot harga]
    D --> E[Pembayaran]
    E --> F{Pembayaran terkonfirmasi server?}
    F -->|Tidak| G[Pending sampai tenggat / gagal / expired]
    G --> H[Lepas stok saat expired atau batal]
    F -->|Ya| I[Order PAID - invoice dan notifikasi]
    I --> J[Revenue bertambah satu kali]
    I --> K[EXIM review]
    K --> L{Syarat pelepasan lengkap?}
    L -->|Tidak| M[HOLD - revisi atau batal/refund]
    L -->|Ya| N[Pickup atau pengiriman]
    N --> O{Penerimaan sesuai?}
    O -->|Tidak| P[Dispute dan penyelesaian]
    O -->|Ya| Q[Order completed dan rekonsiliasi]
```

- Reservasi stok dilakukan atomik di server; harga dikunci pada checkout, bukan ditentukan dari client. TTL sesuai metode pembayaran existing; 15 menit hanya contoh untuk pembayaran otomatis.
- Saat pembayaran terkonfirmasi, sistem mengubah order menjadi `PAID`, menerbitkan invoice PAID, mencatat omzet, membuat catatan komisi 2%, dan memberi notifikasi pabrik/UMKM. Callback/konfirmasi berulang tidak boleh membuat invoice atau revenue ganda.
- Order PAID belum berarti boleh keluar dari gudang. EXIM lock harus lolos dahulu. Status pembayaran, pelepasan, pengiriman, dan settlement dipisahkan.
- Saat pengeluaran fisik, catat berat aktual dan mutasi stok; jangan mengurangi stok dua kali. Saat selesai, rekonsiliasi dan status penyelesaian pendapatan diperbarui. Refund dan selisih ditangani sesuai kebijakan yang disetujui.
- Demo: status pembayaran ditandai simulasi, tidak mengklaim uang benar-benar bergerak. Integrasi PJP nyata hanya bila tersedia dan disepakati.

## 6. Material Connection — penyaluran regional Grade C–D

**Tujuan:** pabrik yang memiliki perca aman tetapi tidak ekonomis dijual dapat memilih UMKM yang sanggup memanfaatkannya di wilayah sekitar. UMKM tidak membayar material maupun ongkir.

### 6.1 Halaman dan isi

| Halaman | Isi / aksi |
|---|---|
| Cari Mitra Pengolahan | Filter kab/kota, provinsi, jenis kain, grade/ukuran, sisa kapasitas, status menerima |
| Profil mitra UMKM | Nama, lokasi, jenis material diterima, portofolio, kapasitas tersisa, jenis pemanfaatan; kontak sensitif terbatas |
| Buat penawaran | Lot C–D, foto, kg, kondisi, jadwal kirim, penerima; biaya material dan ongkir UMKM Rp0 |
| Permintaan masuk | Permintaan dari UMKM; lihat kebutuhan, kapasitas, setujui/tolak dengan alasan |
| Riwayat penyaluran | Status, jumlah, mitra, jadwal, bukti, EXIM, BAST dan pemanfaatan |

### 6.2 Flow matching

```mermaid
flowchart TD
    A[Pabrik input material C-D aman] --> B[Cari mitra regional]
    B --> C[Filter UMKM verified aktif cocok dan berkapasitas]
    C --> D{Mitra tersedia?}
    D -->|Tidak| E[Perluas ke daerah sekitar atau cari pengolah sesuai]
    D -->|Ya| F[Pilih UMKM dan kirim penawaran]
    X[Permintaan material dari UMKM] --> G{Kedua pihak setuju?}
    F --> G
    G -->|Tidak| H[Tolak atau revisi - cari alternatif]
    G -->|Ya| I[Alokasi kg dan kapasitas atomik]
    I --> J{EXIM / syarat pelepasan siap?}
    J -->|Tidak| K[HOLD - jangan kirim]
    K --> J
    J -->|Ya| L[Pabrik kirim material dan tanggung ongkir]
    L --> M{UMKM menerima sesuai?}
    M -->|Tidak| N[Dispute - bukti dan penyelesaian]
    M -->|Ya| O[Konfirmasi berat aktual dan BAST]
    O --> P[Inventori UMKM bertambah]
    P --> Q[UMKM lapor pemanfaatan aktual]
    Q --> R[Dashboard dampak pabrik dan admin]
```

### 6.3 Aturan backend

- Prioritaskan kabupaten/kota yang sama, kemudian wilayah sekitar yang disepakati. Radius numerik belum final. Filter kecocokan material, kondisi keamanan, kapasitas tersisa dan ruang simpan; bukan jarak semata.
- Pabrik boleh membagi satu lot ke beberapa UMKM, tetapi tidak boleh melebihi stok lot. UMKM boleh mengajukan permintaan terlebih dahulu; persetujuan kedua pihak diperlukan.
- Alokasi atomik saat persetujuan final; pembatalan/expiry sebelum kirim melepaskan alokasi stok dan kapasitas. Setelah barang keluar, gunakan mutasi aktual, bukan sekadar release otomatis.
- Tidak ada cart, payment, invoice penjualan, lelang, komisi atau revenue pada Connect. Biaya angkut ditanggung pabrik; jika pabrik mencatat biaya aktual, tampilkan terpisah dari omzet.
- Jika material tidak cocok, tidak aman, atau tidak ada penerima, jangan memaksa penyaluran. Arahkan pabrik ke jalur pengolah yang sesuai.

Status Connect yang diusulkan: `OFFERED / REQUESTED → AGREED → ALLOCATED → RELEASE_READY → SHIPPED → RECEIVED → CLOSED`; cabang `REJECTED`, `EXPIRED`, `HOLD`, `DISPUTED`, `CANCELLED`. Pemanfaatan dicatat dengan log tersendiri, tidak otomatis selesai ketika diterima.

## 7. Dashboard Revenue & Tagihan Komisi

### 7.1 Isi dashboard

- Total omzet material terbayar A–B; jumlah transaksi terbayar; berat material terjual.
- Komisi platform 2%; total refund; penerimaan setelah komisi; status settlement/pencairan jika relevan.
- Grafik omzet berdasarkan periode, filter tanggal dan mode penjualan, riwayat transaksi dengan tombol **Lihat detail**, **Invoice**, **Cetak**.
- Tagihan komisi: nomor tagihan, order terkait, basis komisi, nilai komisi, status tagihan, bukti pembayaran jika metode existing menagih terpisah. Jangan menagih dua kali jika sudah dipotong oleh PJP.
- Sustainability terpisah: kg disalurkan gratis, kg aktual diterima, kg terkonfirmasi dimanfaatkan, mitra aktif, material tertahan, biaya distribusi gratis bila dicatat. Jangan menambahkan nilai estimasi material gratis ke revenue.

### 7.2 Aturan hitung (contoh demo)

```text
nilai_material = harga_snapshot_per_kg × jumlah_kg_order
komisi_pabrik = 0.02 × nilai_material
omzet_terbayar = SUM(nilai_material order dengan pembayaran terkonfirmasi)
omzet_setelah_refund = omzet_terbayar - refund atas nilai material
komisi_net = komisi tercatat - reversal komisi yang disetujui
penerimaan_setelah_komisi = omzet_setelah_refund - komisi_net
```

Contoh: 100 kg × Rp8.000 = Rp800.000; komisi Rp16.000; penerimaan setelah komisi Rp784.000 (sebelum pajak/ongkir/biaya lain). Angka dummy. Ongkir, pajak, biaya PJP dan refund dicatat terpisah. Omzet terbayar tidak sama dengan saldo siap dicairkan; saldo mengikuti mekanisme settlement yang benar-benar digunakan.

**Event pemicu:** `PAYMENT_CONFIRMED` → invoice dan revenue bertambah tepat sekali. `REFUND_CONFIRMED` → reversal terpisah, jangan menghapus riwayat awal. `CONNECT_RECEIVED` → metrik distribusi, bukan omzet. `UTILIZATION_REPORTED` → metrik penggunaan setelah pemeriksaan bukti.

## 8. Pemeriksaan EXIM & Document Center

EXIM adalah fungsi internal pabrik, bukan role publik baru atau otoritas Bea Cukai. Gunakan akun Pabrik dengan hak akses staf yang sesuai apabila sistem mendukung. Admin Kainara memantau, tetapi tidak menggantikan persetujuan resmi.

| Dokumen | Jalur | Kapan tersedia | Isi utama |
|---|---|---|---|
| Commercial Invoice / Invoice PAID | A–B | Invoice komersial mengikuti order; status PAID setelah pembayaran terkonfirmasi | Nomor, penjual/pembeli, lot, harga, kg, total, ongkir/pajak jika berlaku, status bayar |
| Laporan Pendukung Kepabeanan | A–B dan C–D sesuai kebutuhan | Sebelum pelepasan, diperbarui sesuai hasil pemeriksaan EXIM | Asal dan identitas lot, klasifikasi aktual, jumlah, tujuan, referensi dokumen resmi, pemeriksa, status |
| Rekonsiliasi Fiskal dan Stok | A–B dan C–D sesuai relevansi | Setelah mutasi fisik aktual; rekap periode | Berat awal, keluar, sisa, selisih, nilai, kewajiban fiskal bila berlaku, referensi pengeluaran |
| Berita Acara Serah Terima (BAST) | C–D | Draft sebelum kirim bila perlu; final setelah penerimaan dikonfirmasi | Pabrik, UMKM, lot, kg aktual, kondisi, tanggal, tujuan, bukti serah terima, material dan ongkir gratis bagi UMKM |
| Laporan Pemanfaatan Material | A–B dan C–D | Setelah UMKM melaporkan penggunaan | Kg diterima, dipakai, stok sisa, residu, bukti, tujuan akhir |

### 8.1 Alur dokumen

1. Buka **Pemeriksaan EXIM → Antrean**; filter `SALE` atau `CONNECT`, buka detail transaksi.
2. Lihat informasi lot, asal, tujuan, jumlah, bukti, status pembayaran (khusus SALE), serta checklist syarat dan referensi resmi.
3. Jika syarat belum lengkap, set `HOLD` dengan alasan; sistem melarang aksi release/dispatch. Jika lengkap, staf berwenang menyatakan `RELEASE_READY` setelah verifikasi yang diperlukan.
4. Generate/preview dokumen pendukung sebelum barang keluar; setelah pengiriman/serah terima, masukkan berat aktual, bukti dan referensi final.
5. BAST final setelah penerimaan Connect; rekonsiliasi setelah mutasi aktual. Laporan pemanfaatan muncul setelah data UMKM diterima.
6. Pada **Document Center**, setiap dokumen punya `View`, `Download PDF`, `Print`; draft/final dibedakan, versi dan tanggal dicatat. Dokumen yang belum siap menampilkan alasan, bukan PDF kosong.

Dokumen Kainara adalah dokumen komersial/internal pendukung, bukan dokumen BC resmi, faktur pajak resmi, sertifikasi lingkungan atau persetujuan otomatis. Jenis dokumen resmi, kewajiban fiskal, dan kelayakan pelepasan ditentukan EXIM berdasarkan klasifikasi dan ketentuan yang berlaku. Jangan mengasumsikan material gratis otomatis bebas kewajiban.

## 9. Notifikasi dan status

| Event | Notifikasi pabrik | Aksi tujuan |
|---|---|---|
| `VERIFICATION_APPROVED / NEEDS_REVISION` | Verifikasi disetujui / perlu revisi | Profil |
| `LOT_PUBLISHED` | Lot telah tayang | Detail lot |
| `ORDER_CREATED` | Pesanan baru (belum tentu dibayar) | Detail order |
| `PAYMENT_CONFIRMED` | Pembayaran berhasil, invoice tersedia | Order / invoice |
| `CONNECT_REQUESTED` | Permintaan material baru | Detail permintaan |
| `CONNECT_AGREED / REJECTED` | Penawaran disetujui / ditolak | Detail Connect |
| `RELEASE_BLOCKED / READY` | Pemeriksaan EXIM tertahan / siap keluar | EXIM |
| `MATERIAL_RECEIVED` | Material diterima UMKM | Detail order/Connect |
| `DOCUMENT_READY` | Dokumen siap dicetak | Document Center |
| `UTILIZATION_REPORTED` | Laporan pemanfaatan diperbarui | Impact |
| `COMMISSION_BILLED / PAID` | Tagihan komisi tersedia / dibayar | Tagihan komisi |

Notifikasi menyimpan `recipient_id`, `event_type`, `entity_id`, `created_at`, `read_at`; tandai terbaca dan arahkan ke objek yang benar. Jangan mengekspos detail transaksi kepada user lain.

## 10. Handoff teknis (usulan skema, sesuaikan repository)

| Entitas | Field minimum |
|---|---|
| `organizations / users` | id, role, owner/member, verification_status, region, profile_ref |
| `lots` | id, factory_id, grade, channel, material_type, total_kg, available_kg, reserved_kg, status, price_mode |
| `material_orders` | id, factory_id, umkm_id, lot_id, qty_kg, price_snapshot, shipping, payment_status, release_status, fulfillment_status |
| `partner_profiles` | umkm_id, region, accepted_material_types, capacity_kg, available_capacity_kg, receiving_status |
| `connect_requests` | id, factory_id, umkm_id, lot_id, initiated_by, requested_kg, agreed_kg, actual_kg, status, shipping_payer=FACTORY |
| `payments / refunds` | id, order_id, provider_ref, amount, status, confirmed_at, idempotency_key |
| `commission_entries` | order_id, basis, rate_snapshot=0.02, amount, adjustment, billing_status |
| `exim_reviews / documents` | entity_type, entity_id, document_type, review_status, reference, version, generated_at, file_ref |
| `stock_events / utilization_logs` | lot_id, transaction_id, event_type, actual_kg, evidence_ref, actor_id, timestamp |
| `notifications / audit_logs` | recipient/actor, entity_id, event, timestamp, read status atau perubahan |

### Action contract

Nama action bersifat usulan, bukan endpoint yang telah ditemukan di source code.

```text
submitFactoryVerification / reviewFactoryVerification
createLot / updateLot / publishLot
reserveMaterialOrder / confirmPayment / expireReservation
searchLocalPartners / createConnectOffer / respondConnectRequest
allocateConnectMaterial / cancelConnectAllocation
reviewExim / confirmRelease / recordDispatch / confirmReceipt
getFactoryRevenue / getCommissionBills / recordRefund
listDocuments / generateDocument / getAuthorizedDocument
getFactoryImpact / listNotifications / markNotificationRead
```

- Server mengontrol role dan owner untuk setiap write dan pembacaan data sensitif. Pabrik hanya mengakses lot/order/Connect/dokumen miliknya; UMKM hanya data yang terkait dirinya; admin sesuai kewenangan. Akun Umum tidak bisa membuat lot atau mengakses dokumen internal pabrik.
- Validasi harga, stok, grade, kapasitas, komisi, state transition dan status pembayaran di server. Gunakan transaksi atomik serta idempotency untuk pembayaran, pengeluaran, dan dokumen.
- Pisahkan unit kg B2B/Connect dari unit produk dan kursi workshop. Jangan membuat satu tabel checkout yang mencampur semua proses tanpa discriminator dan constraint yang jelas.
- Simpan snapshot nilai transaksi/dokumen, waktu dan aktor perubahan. Jangan meletakkan kredensial, data rekening, dokumen legalitas atau URL file privat pada katalog publik.
- Pertahankan tema dan komponen UI existing; tambahkan empty, loading, error, blocked dan success states pada fitur baru.

## 11. Checklist implementasi & acceptance test

### P0 — demo alur lengkap

- [ ] Profil/verifikasi pabrik: belum VERIFIED tidak dapat publish/menyalurkan; admin approve membuka akses.
- [ ] Lot A–B dapat publish; C–D ditolak marketplace berbayar dan diarahkan ke Connect.
- [ ] Fixed Price dan harga menurun existing tetap bekerja; checkout memvalidasi kg, MOQ, stok dan harga.
- [ ] Pembayaran demo terkonfirmasi: order PAID, invoice dapat dicetak, omzet bertambah sekali, notifikasi masuk, komisi 2% tercatat.
- [ ] Pending/expired tidak menambah omzet; reservasi dilepas tepat sekali saat expiry/batal.
- [ ] Material Connection menampilkan UMKM lokal yang sesuai jenis dan kapasitas; kedua pihak bisa memulai penawaran/permintaan.
- [ ] Connect disetujui: alokasi stok & kapasitas; material dan ongkir Rp0 untuk UMKM, tidak membuat payment/komisi/revenue.
- [ ] EXIM HOLD memblokir pengeluaran kedua jalur; RELEASE_READY membuka aksi kirim/serah terima.
- [ ] Bukti penerimaan aktual tersedia; BAST C–D dan rekonsiliasi dibuat pada tahap yang benar.
- [ ] Invoice, pendukung kepabeanan, rekonsiliasi fiskal/stok dapat dilihat dan dicetak sesuai ketersediaan; draft/final jelas.
- [ ] Dashboard revenue, tagihan komisi, transaksi, dan notifikasi menunjukkan data konsisten; penyaluran gratis hanya masuk metrik dampak.
- [ ] Hak akses: pabrik A tidak bisa melihat/ubah order, rekening, dokumen pabrik B; akun umum ditolak dari fungsi pabrik.

### P1 — penguatan

- [ ] Uji dua checkout/penawaran bersamaan atas stok atau kapasitas terakhir; hanya alokasi valid yang berhasil.
- [ ] Uji callback pembayaran duplikat, pembayaran terlambat, pembatalan, refund dan dispute.
- [ ] Filter periode dan export revenue/komisi; laporan mutasi stok bulanan.
- [ ] Pelaporan pemanfaatan aktual dari UMKM, pemeriksaan bukti, neraca kg dan penanganan residu; tidak menghitung ganda.
- [ ] Uji regresi akun Admin, UMKM dan Umum; fitur katalog produk/workshop tidak mengganggu B2B.

## 12. Acuan dan batasan

- Dokumen internal: `Kainara_SEVENT_X_Revisi_V4.docx` (dibaca untuk penyelarasan keputusan bisnis dan dokumen). Rincian layar mengacu pula pada screenshot akun Pabrik serta pembahasan terbaru tentang revenue, verifikasi dan notifikasi.
- Figma master V4: https://www.figma.com/design/K0DtPToHYiomi0UCTwyRFJ/Sevent?node-id=345-380
- Figma marketplace Pabrik: https://www.figma.com/design/K0DtPToHYiomi0UCTwyRFJ/Sevent?node-id=345-522
- Figma Material Connect: https://www.figma.com/design/K0DtPToHYiomi0UCTwyRFJ/Sevent?node-id=345-589
- Figma Engineering Handoff: https://www.figma.com/design/K0DtPToHYiomi0UCTwyRFJ/Sevent?node-id=346-779

Spesifikasi ini tidak mengubah source code/Figma. Nama halaman, schema, action, dan status merupakan usulan implementasi yang perlu dipetakan ke repository existing. Belum dilakukan audit source code. Parameter MOQ/kuota/TTL, radius regional, prosedur refund/dispute, metode pembayaran nyata, verifikasi legalitas dan persyaratan EXIM per transaksi masih perlu dikunci oleh tim. Komisi material 2% dan Connect gratis termasuk ongkir sudah menjadi keputusan desain; jangan mengubahnya tanpa persetujuan tim.
