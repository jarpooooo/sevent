# Kainara — Ekosistem Ekonomi Sirkular Sisa Tekstil Hulu ke Hilir

> **Dokumen Konsep, Urgensi, Validasi Lapangan, Inovasi, dan Ruang Lingkup MVP**  
> **Kompetisi:** SEVENT X — Software Development (Kategori Website)  
> **Subtema SDGs:** SDG 12 (*Responsible Consumption and Production*), didukung SDG 8 (*Decent Work and Economic Growth*)

---

## 1. Ringkasan Singkat: Apa Itu Kainara?

**Kainara** adalah platform web yang menyambungkan **rantai pengelolaan sisa tekstil dari hulu ke hilir** — menghubungkan **pabrik garmen/tekstil**, **UMKM pengolah perca**, dan **masyarakat umum**.

Alih-alih membiarkan sisa potongan kain pabrik berakhir menumpuk atau dibakar ketika satu penerima penuh, Kainara menyediakan satu ekosistem utuh:

1. **Hulu → Tengah (Pabrik ke UMKM):** Memilah sisa kain secara jelas berdasarkan kategori dan kualitas (*Grade A–E*). Kain layak pakai (**Grade A & B**) dapat dijual murah oleh pabrik secara transparan, sedangkan limbah perca, potongan campuran, hingga serpihan mikro (**Grade C, D, & E**) disalurkan **gratis (Rp0)** melalui **Material Connect** (tanpa checkout, tanpa komisi, ongkir ditanggung pabrik).
2. **Tengah → Hilir (UMKM ke Masyarakat Umum):** Membantu UMKM mengolah dan menyerap bahan secara produktif melalui **Kelas/Workshop mengolah limbah** dan **E-Commerce produk jadi hasil upcycling**, lengkap dengan tiket, invoice, dan laporan pendapatan otomatis.

Dengan alur ini, sisa kain dari pabrik tidak berhenti sebagai tumpukan di gudang UMKM, melainkan benar-benar berubah menjadi keterampilan dan produk bernilai jual.

---

## 2. Latar Belakang & Bukti Validasi Lapangan

### Mengapa konsep awal direvisi?
Pada rancangan awal, kami sempat berasumsi bahwa pabrik cukup "menjual limbah kain ke UMKM" sebagai alternatif pengepul. Setelah berdiskusi dengan dosen pembimbing dan turun langsung melakukan **wawancara serta validasi prototipe ke pelaku UMKM pengolah limbah di Yogyakarta**, kami menemukan bahwa realitas di lapangan jauh lebih dalam dari sekadar transaksi jual-beli limbah.

### Studi Kasus Lapangan: Tukik Eco Learning Space (Yogyakarta)
Pada **29 November 2026**, tim kami mengunjungi dan mewawancarai **Ibu Yenny Christin, S.E.** (*Founder* **Rumah Tukik / Tukik Eco Learning Space**, Yogyakarta) — pelaku kriya dan edukasi upcycling berpengalaman yang karyanya telah diakui di berbagai ajang (termasuk *Top 3 Perempuan Kreatif & Inovatif* dan *Indonesia Creative 2025*).

Dari percakapan dan peninjauan studio bersama Ibu Yenny, ditemukan **empat fakta kunci di lapangan**:

1. **Limbah pabrik adalah tanggung jawab pabrik, bukan "sampah" yang pantas dibebankan harganya ke UMKM.**  
   Menurut Ibu Yenny, pabrik memiliki kewajiban moral dan operasional untuk memastikan limbah produksinya tidak mencemari lingkungan. Untuk kain yang sifatnya benar-benar limbah/perca kualitas rendah, tidak adil jika UMKM yang justru membantu mengolah limbah disuruh membayar "sampah" pabrik — seharusnya pabrik yang memfasilitasi penyaluran (termasuk pengantaran) ke UMKM pengolah.
2. **Penjualan oleh pabrik tetap masuk akal khusus untuk kualitas bagus (*Grade A & B*) dengan harga murah.**  
   Sisa kain yang masih utuh, mendekati kualitas baru, atau hanya terbatas panjang/cacat minor (*Grade A & B*) wajar dijual oleh pabrik selama harganya terjangkau sehingga UMKM tetap mendapatkan margin produksi yang sehat.
3. **Risiko limbah berakhir dibakar saat saluran pabrik hanya bergantung pada satu penerima.**  
   Dalam pengalaman nyata di Tukik, pabrik yang sudah mengenal Ibu Yenny berkali-kali mengirimkan sisa kain dalam jumlah besar (hingga belasan karung besar) terus-menerus ke satu tempat saja. **Masalah krusial muncul ketika kapasitas Tukik penuh dan terpaksa menolak:** karena pabrik tidak memiliki jejaring ke UMKM pengolah lain, **sisa kain yang ditolak tersebut akhirnya berisiko dibakar atau dibuang.**
4. **Kunci penyerapan limbah di hilir: Kelas/Workshop & pasar masyarakat (terutama ibu-ibu).**  
   Menerima kiriman kain sisa dalam jumlah sangat banyak membuat satu UMKM kesulitan bila harus mengolah semuanya sendirian. Ibu Yenny membuktikan solusi yang berjalan nyata di lapangan: **membuka kelas/workshop mengolah limbah kain** menjadi produk kriya dan fesyen (tas anyam beraplikasi perca, pouch, keset/taplak anyam, hiasan dinding, cermin, hingga busana upcycling). Antusiasme peserta — terutama ibu-ibu — sangat tinggi, dan karya yang dihasilkan benar-benar bagus serta layak jual.

> **Batasan kejujuran data:** Temuan di atas merupakan **bukti studi kasus primer dari satu studio UMKM nyata (Tukik, Yogyakarta)**, bukan generalisasi statistik seluruh industri garmen Indonesia. Namun kasus nyata ini secara konkret membuktikan adanya celah serius pada rantai hulu-ke-hilir pengelolaan sisa kain yang perlu diselesaikan dengan sistem digital.

---

## 3. Urgensi Masalah (Kenapa Ini Penting Diselesaikan?)

Di Indonesia, volume timbulan limbah tekstil secara nasional sangat besar (merujuk data SIPSN sekitar ±2,3 juta ton/tahun, dengan porsi daur ulang/pemanfaatan ulang yang masih rendah). Di tingkat operasional, masalah ini tidak selesai hanya karena "kurang niat peduli lingkungan", melainkan karena **rantai hulu-ke-hilirnya terputus di tiga titik**:

| Titik Rantai | Masalah Nyata di Lapangan | Konsekuensi Jika Tidak Diselesaikan |
|---|---|---|
| **1. Hulu (Pabrik)** | Pabrik hanya mengenal segelintir penerima limbah, tidak punya sistem pencatatan klasifikasi mutu (*grade*), dan pabrik berstatus Kawasan Berikat terikat aturan administrasi Bea Cukai/EXIM saat mengeluarkan barang. | Saat satu penerima penuh dan menolak, pabrik tak punya jalur alternatif → **sisa kain bersih berisiko berakhir dibakar/dibuang.** |
| **2. Tengah (UMKM Pengolah)** | UMKM kebanjiran bahan campur aduk saat menerima kiriman besar sekaligus, namun kesulitan mencari bahan terpilah (*Grade A–B*) dengan harga transparan serta belum punya sistem terpadu untuk mengelola jadwal kelas dan penjualan produk. | UMKM kewalahan mengolah sendiri; potensi pemberdayaan masyarakat dan nilai ekonomi produk upcycling tidak terskala. |
| **3. Hilir (Masyarakat & Pasar)** | Masyarakat yang ingin belajar mengolah kain sisa atau membeli produk upcycling berkualitas belum memiliki kanal terpusat yang terhubung langsung dengan pelaku UMKM pengolah limbah. | Penyerapan produk olahan lambat → perputaran bahan macet di tengah → tidak mengurangi pembakaran limbah di hulu. |

**Kesimpulan urgensi:** Selama pabrik tidak tersambung ke banyak UMKM pengolah dan UMKM tidak tersambung ke pasar kelas & pembeli di hilir, kain sisa yang seharusnya bisa menjadi karya bernilai ekonomi akan terus berakhir di tempat pembuangan atau tungku pembakaran.

---

## 4. Solusi & Inovasi Kainara

Kainara dirancang sebagai **jembatan hulu-ke-hilir** yang menghubungkan keempat pihak dalam satu alur kerja yang jelas, terukur, dan realistis untuk dioperasikan.

### Pilar 1 — Klasifikasi Sisa Kain & Dua Jalur Penyaluran (Pabrik → UMKM)
Setiap lot kain yang masuk dari pabrik wajib diklasifikasikan secara standar agar UMKM tahu persis kondisi bahan sebelum mengambil/membeli:

- **4 Kategori Utama:**
  1. **Cutting Offcuts** — sisa pemotongan pola (contoh: perca denim, perca katun).
  2. **End-of-roll** — sisa panjang gulungan kain (contoh: sisa gulungan twill).
  3. **Defective Fabric** — tidak memenuhi standar QC pabrik (contoh: cacat tenun, cacat warna).
  4. **Mixed Textile Scraps** *(khusus jalur Material Connect)* — potongan kecil campuran (contoh: perca majun, perca mikro).
- **12 Subkategori Bahan:** Katun, Denim, Polyester, Rayon, Jersey, Canvas, Twill, Linen, Fleece, Batik, Satin, Corduroy.
- **5 Tingkat Kelayakan (*Grade A–E*):**
  - **Grade A:** Kain utuh mendekati kualitas baru → *layak dijual murah oleh pabrik.*
  - **Grade B:** Kain dengan keterbatasan panjang atau cacat minor → *layak dijual murah oleh pabrik.*
  - **Grade C:** Perca yang masih dapat dijahit secara langsung → *masuk **Material Connect** (Rp0 gratis, ongkir pabrik).*
  - **Grade D:** Perca yang membutuhkan pengolahan tambahan → *masuk **Material Connect** (Rp0 gratis, ongkir pabrik).*
  - **Grade E:** Potongan mikro atau majun untuk isian & daur ulang serat → *masuk **Material Connect** (Rp0 gratis, ongkir pabrik).*

**Pemisahan jalur penyaluran:**
- **Jalur Katalog Jual (Grade A & B):** Pabrik menjual sisa kain berkualitas layak pakai dengan harga terjangkau lewat Harga Tetap Regional (radius 50 km) dengan sistem beli parsial sesuai kebutuhan UMKM.
- **Jalur Material Connect (Grade C, D, & E serta *Mixed Textile Scraps*):** Menyambungkan limbah perca hingga serpihan mikro dari pabrik ke jaringan UMKM pengolah secara **gratis (Rp0)** tanpa checkout, tanpa komisi, dan dengan **ongkir ditanggung pabrik**, sehingga ketika satu UMKM penuh pabrik memiliki pilihan UMKM lain yang siap menerima dan mengolahnya.
- **Kepatuhan Administrasi & EXIM (*Compliance Lock*):** Khusus pabrik besar/Kawasan Berikat, barang tidak langsung keluar gudang hanya karena pembayaran masuk. Petugas EXIM pabrik memeriksa data kepabeanan terlebih dahulu sebelum barang boleh dikirim, dibantu generator otomatis **3 dokumen internal (.docx & .pdf)**: *Invoice Komersial*, *Laporan Pendukung Kepabeanan*, dan *Lembar Rekonsiliasi Fiskal & Stok*.

### Pilar 2 — Kelas / Workshop Mengolah Limbah (UMKM → Masyarakat)
Terinspirasi langsung dari model sukses Ibu Yenny di Tukik Learning Space:
- UMKM dapat membuat dan menerbitkan jadwal **Workshop offline** (judul, deskripsi, lokasi, jadwal, kuota, harga tiket atau gratis).
- Masyarakat umum (`Pengguna`) mendaftar, membayar melalui simulasi Virtual Account, menerima **notifikasi**, **nota pembayaran**, dan **tiket digital otomatis** (*generate ticket*).
- UMKM dapat memantau daftar peserta dan memverifikasi tiket saat kelas berlangsung.

### Pilar 3 — E-Commerce Produk Upcycling & Dashboard Pendapatan UMKM
- UMKM dapat mengunggah dan menjual **produk jadi hasil olahan limbah kain** (tote bag, pouch, keset anyam, kriya dekorasi, dll.) langsung ke masyarakat umum.
- Alur pembelian seragam dengan workshop (keranjang/beli → bayar VA → invoice/nota otomatis → notifikasi → pelacakan status).
- **Dashboard Revenue UMKM** terintegrasi:
  - Menampilkan **total omzet**, **total transaksi berhasil**, dan **riwayat transaksi**.
  - Filter terpisah untuk **Semua**, **Workshop**, dan **Produk**.
  - Cetak **Invoice** per transaksi serta pembuatan **Laporan Penghasilan** otomatis yang sudah mencakup perhitungan **komisi platform 5%**.

### Model Bisnis Transparan
| Sumber Pendapatan | Tarif | Ditanggung Oleh | Keterangan |
|---|---:|---|---|
| Transaksi Lot Kain Layak Jual (Grade A–B) | **5%** | Pabrik | Dari nilai material; UMKM tidak dikenakan biaya platform (Rp0). |
| Transaksi Workshop & Produk Jadi UMKM | **5%** | UMKM | Tercatat otomatis pada Laporan Penghasilan UMKM; pembeli umum tidak dikenakan biaya platform. |

---

## 5. Ruang Lingkup MVP (Yang Sudah Dibangun di Website)

MVP Kainara dibangun sebagai aplikasi web responsif berbasis **Next.js (App Router), React, TypeScript, Tailwind CSS, dan Motion**, di-deploy di **Firebase Hosting** (`kainara-id`), dengan pembagian **4 peran aktif**:

| Peran | Fitur Utama di MVP |
|---|---|
| **Publik / Tamu** | Beranda cerita hulu-ke-hilir, halaman **Tentang** (dokumentasi studi kasus lapangan Rumah Tukik Yogyakarta), simulasi kebutuhan kain UMKM, Alur Kerja interaktif 4 peran, FAQ, Kontak, serta halaman Masuk. |
| **Pabrik (+ EXIM)** | Manajemen **Lot Saya** & **Tambah Lot** (kategori, 12 bahan, Grade A–E, 4 foto bukti, data kepabeanan), profil pabrik dengan status Kawasan Berikat (izin KB & kantor pabean wajib bagi pabrik KB, opsional bagi non-KB), **Pesanan Masuk**, **Pemeriksaan EXIM** (*Compliance Lock*), pratinjau & unduh **3 dokumen `.docx`/`.pdf`**, dan **Tagihan Komisi 5%** (grafik ubin penjualan 7 hari). |
| **UMKM** | Belanja bahan di **Katalog** (tab **Harga Tetap Regional** dan **Material Connect**), Checkout & pelacakan **6 status pesanan**, unduh Invoice; plus menu **Pendapatan**, **Workshop** (buat jadwal, cek peserta & unduh daftar peserta), dan **Produk** (jual produk upcycling, cek pesanan & cetak invoice penjualan). |
| **Pengguna (Masyarakat Umum)** | Beranda *"Belajar dari sisa kain"*, verifikasi akun, daftar & bayar **Workshop** (nota + tiket otomatis), belanja **Produk UMKM**, riwayat **Pembelian**, dan notifikasi pembayaran berhasil. |
| **Admin** | Dashboard terpisah (`/admin`) dengan sidebar: Ringkasan, verifikasi akun **UMKM** & **Pabrik**, pengelolaan akun & aktivitas **Pengguna** (verifikasi manual, penangguhan, riwayat tiket & pembelian), serta pemantauan **Pesanan** & penerusan konfirmasi kurir. |

### Arsitektur Teknis & Batasan Demo (Transparan)
- **Autentikasi & Basis Data Peran:** Menggunakan **Firebase Authentication (Google)** dan **Cloud Firestore** (`firestore.rules` terpasang untuk kontrol akses berbasis peran), serta akun demo bawaan agar juri dapat menguji keempat peran dalam satu browser tanpa hambatan.
- **Penyimpanan Media Unggahan:** Disiapkan dukungan **Supabase Storage** untuk unggahan foto (lot, workshop, produk) dengan mekanisme *fallback* lokal otomatis agar demo tetap berjalan mulus dalam segala kondisi jaringan.
- **Batasan MVP Lomba:** Transaksi pesanan, pembayaran Virtual Account, stok, workshop, dan produk pada versi *static export* ini berjalan sebagai simulasi interaktif di sisi klien (`localStorage`) dan seluruh angka harga/stok contoh diberi label demo secara jujur. Tahap produksi lanjutan mencakup pemindahan penuh koleksi transaksi ke Firestore (stok atomik), integrasi webhook PJP berizin, serta validasi kepabeanan langsung bersama tim EXIM pabrik mitra.

---

## 6. Kesesuaian Tema SEVENT X & Dampak SDGs

- **SDG 12 (*Responsible Consumption and Production*):**
  - **Target 12.5:** Mengurangi timbulan limbah tekstil dengan mencegah sisa kain pabrik berakhir dibakar/dibuang saat satu penerima penuh, melalui penyaluran ke jaringan UMKM pengolah dan penyerapan via kelas workshop serta produk upcycling.
  - **Target 12.2:** Efisiensi sumber daya dengan memanfaatkan kain pra-konsumsi Grade A–B sebagai substitusi sebagian pembelian kain baru bagi UMKM.
  - **Target 12.6:** Mendorong pencatatan praktik industri yang lebih tertib melalui data lot, mutasi stok, dan dokumen pendukung kepabeanan.
- **SDG 8 (*Decent Work and Economic Growth* — Target 8.3):**
  - Membuka sumber pendapatan baru bagi UMKM pengolah limbah dan ibu-ibu peserta workshop melalui penjualan kelas keterampilan dan produk kriya bernilai tambah.

---

## 7. Inventaris Bukti Lapangan (Untuk Proposal & Video Demo 5 Menit)

Seluruh dokumentasi berikut diambil langsung pada kunjungan ke **Tukik Eco Learning Space (Ibu Yenny Christin, Yogyakarta)** pada 29 November 2026:

### Foto Terbaik yang Sudah Dioptimasi di Website (`public/images/lapangan/`)
| File WebP di Website | File Asli di `assets/` | Isi & Nilai Pembuktian |
|---|---|---|
| `wawancara-tukik.webp` | `IMG_20261129_145149_858.jpg` | Diskusi langsung tim bersama Ibu Yenny di ruang studio berlatar karya bunga perca dan deretan sertifikat resmi. |
| `validasi-aplikasi.webp` | `IMG_20261129_150909_860.jpg` | Momen uji coba & validasi langsung tampilan website Kainara di laptop bersama Ibu Yenny. |
| `karya-perca.webp` | `IMG_20261129_144751_290.jpg` | Bukti karya olahan nyata: keset/taplak tenun perca, cermin berbingkai bola perca, bantal, dan kap lampu. |
| `tas-kriya.webp` | `IMG_20261129_144733_687.jpg` | Bukti karya bernilai jual tinggi: lukisan kain patchwork, clutch anyam bunga satin perca, pouch batik, dan tas rajut perca. |
| `studio-tukik.webp` | `IMG_20261129_144626_333.jpg` | Area luar *Tukik Eco Learning Space — Save The Earth* lengkap dengan galon-galon berisi tumpukan perca kain. |
| `tim-tukik.webp` | `IMG_20261129_155935_137.jpg` | Foto bersama tim Kainara dan Ibu Yenny di depan instalasi logo Tukik. |

### Rekomendasi Klip Video untuk Video Demo YouTube (Maks. 5 Menit)
- **Detik 0:00–0:35 (Hook / Pembuktian Masalah Nyata):** Gabungkan `VID_20261129_145101.mp4` (wawancara, landscape), `VID_20261129_145950.mp4` (deretan sertifikat Ibu Yenny, landscape), `VID_20261129_150424.mp4` (karya perca, landscape), dan cuplikan singkat testimoni Ibu Yenny `VID_20261129_150607.mp4` *(perhatikan rotasi portrait saat editing)*.
- **Detik 0:35–4:30:** Demo alur lengkap website (Pabrik + EXIM + 3 Dokumen → UMKM Katalog & Material Connect → UMKM Workshop & Produk + Laporan Komisi 5% → Pengguna beli tiket & produk → Admin).
- **Detik 4:30–5:00:** Cuplikan validasi laptop `VID_20261129_150923.mp4` / foto `tim-tukik.webp` + penutup dampak SDG 12.
- *(Catatan: abaikan `VID-20261129-WA0012.mp4` karena bukan klip wawancara/karya).*
