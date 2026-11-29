# Arsitektur Kainara

Kainara adalah platform ekonomi sirkular sisa tekstil dari hulu ke hilir: pabrik menyalurkan kain terpilah (Grade A dan B dijual terjangkau; Grade C dan D gratis Rp0 melalui Material Connect dengan ongkir pabrik; Grade E diarahkan ke Residual Routing), UMKM mengolah bahan menjadi kelas workshop dan produk siap jual, masyarakat umum mendaftar workshop atau membeli produk, dan Admin mengatur verifikasi serta pemantauan kurir.
Ini front-end demo: Next.js static export (`output: "export"`), Firebase Hosting, Firebase Auth (Google) dan Firestore untuk peran akun, serta dukungan opsional Supabase Storage untuk unggahan gambar.
Belum ada backend untuk pesanan, pembayaran, atau stok. Semua pesanan, profil, dan stok tersimpan di `localStorage` browser.

## Struktur folder

```
app/
  (admin)/      Dashboard admin: sidebar kiri tanpa navbar atas. /admin (ringkasan), /admin/umkm, /pabrik, /pesanan, dan detail tiap baris.
  (site)/
    (publik)/   Beranda (/), Tentang (/tentang), Alur kerja (/alur-kerja), Kontak (/kontak)
    (umkm)/     Katalog, Detail lot, Checkout, Pesanan saya, Usaha saya (Pendapatan, Kelola Workshop, Produk Saya) — khusus peran UMKM
    (pabrik)/   Lot saya, Tambah lot, Pesanan masuk, Pemeriksaan EXIM, Tagihan komisi — khusus peran Pabrik
    (peserta)/  Beranda pengguna (/beranda), Workshop, Produk, Pembelian saya, Pembayaran, Verifikasi — khusus peran Pengguna
    (akun)/     Profil, Pratinjau dokumen (/dokumen)
    masuk/      Masuk dan daftar untuk 4 peran (UMKM, Pabrik, Pengguna, Admin)
  features/     Satu folder per area: publik, umkm, pabrik, workshop, produk, admin, akun, auth, notif
  components/   ui, mosaic, motion, layout (Navbar), brand
  lib/
    domain/     Aturan bisnis murni (tipe, harga, komisi 2% pabrik & 5% UMKM, filter, workshop, produk)
    data/       lots-repo (antarmuka), seed/, cache
    format.ts   rupiah, num
    firebase.ts Inisialisasi Firebase klien (lazy)
    supabase-storage.ts  Unggah gambar opsional ke Supabase Storage (fallback lokal bila bucket belum aktif)
firestore.rules  Aturan Firestore (proyek kainara-id)
```

Route group `(publik)`, `(umkm)`, `(pabrik)`, `(peserta)`, `(admin)`, `(akun)` tidak muncul di URL. Pembatas akses ketat per peran ada di `features/auth/RoleGuard.tsx` (tamu hanya mengakses `(publik)` dan `/masuk`; masing-masing peran hanya melihat ruang kerjanya sendiri).

## Peran

- **UMKM** dan **Pabrik**: bisa masuk dengan Google (peran disimpan di Firestore `users/{uid}`) atau akun demo.
- **Pengguna (Masyarakat Umum)**: masuk dengan Google (langsung terverifikasi, peran disimpan di Firestore `users/{uid}`), email dan kata sandi, atau akun demo untuk mendaftar workshop dan membeli produk UMKM.
- **Admin**: akun demo di halaman Masuk. Memverifikasi akun UMKM/pabrik dan meneruskan konfirmasi kurir.
- **EXIM** bukan akun terpisah: petugas EXIM adalah staf pabrik. Menu "Pemeriksaan EXIM" ada di navbar pabrik (`/pemeriksaan-exim`), nama dan jabatan
  petugas diisi di profil pabrik dan tercetak sebagai pemeriksa di dokumen. Batasan demo: satu orang bisa menyiapkan dan menyatakan terpenuhi.

## Alur pesanan (6 status)

Pesanan dibuat, Pembayaran berhasil, Barang dipersiapkan, Dikirim atau siap diambil, Barang diterima, Transaksi selesai.

- **Pembayaran:** virtual account lewat PJP. Di produksi, PJP mengirim webhook ke server (tanda tangan diperiksa, lalu Get Status API sebagai
  pemeriksaan kedua) dan dana ditahan sampai barang diterima. Di demo, tombol "Simulasikan notifikasi PJP" di `/pesanan-saya/bayar` meniru webhook.
  Webhook butuh server (mis. Cloud Functions); static export tidak bisa menerimanya.
- **Konfirmasi barang diterima:** ambil sendiri, dikonfirmasi UMKM. Diantar (JNE atau J&T), dikonfirmasi kurir dan diteruskan ke Panel admin.
- **Stok:** stok tersedia = stok lot dikurangi jumlah pesanan (`useAvailable` di `features/umkm/pesanan/orders.ts`). Stok fisik tidak berkurang
  sampai barang keluar.
- **Komisi 2%** dihitung dari nilai barang dan ditanggung pabrik untuk transaksi jual Grade A dan B. UMKM tidak kena biaya platform.
- **Dua jalur distribusi lot:** Harga tetap regional (Grade A & B) dan Material Connect (Grade C & D serta Mixed Textile Scraps — gratis Rp0, tanpa checkout, tanpa komisi, ongkir ditanggung pabrik). Grade E tidak masuk katalog (Residual Routing).

## Verifikasi akun

UMKM: identitas, bukti usaha (NIB opsional; boleh foto tempat produksi atau katalog), kebutuhan material, pemeriksaan admin.
Pabrik: identitas, NIB 13 digit (wajib), NPWP, status Kawasan Berikat (izin KB & kantor pabean wajib jika Kawasan Berikat, opsional jika non-KB), dokumen pendukung pabrik (opsional), pemeriksaan admin. Admin menyetujui atau meminta revisi dengan catatan.

## Compliance Lock dan dokumen

- Barang tidak boleh dikirim atau diambil hanya karena UMKM sudah membayar. Pabrik mengisi stock opname dan data kepabeanan lot, lalu "Tandai
  disiapkan" mengirim pesanan ke EXIM (`statusPengeluaran`: draf, verifikasi, dokumen, ditahan, terpenuhi). Tombol kirim pabrik baru aktif setelah
  EXIM menyatakan terpenuhi dan resi atau kode pickup terisi.
- Tiga dokumen .docx (invoice, laporan kepabeanan, rekonsiliasi) dihasilkan dari satu sumber data: `app/lib/documents/` (specs, context, render),
  template di `public/templates/`, peta placeholder di `docs/PLACEHOLDER.md`. Data kosong tertulis "Menunggu" atau "Belum diverifikasi", tidak pernah angka karangan.
- **Pratinjau dan unduhan** (`/dokumen?id=&jenis=`): template .docx diisi lalu ditampilkan sebagai halaman (docx-preview). Unduh DOCX langsung dari berkas yang
  diisi; Unduh PDF dibuat di browser (html2canvas-pro + jsPDF) dari halaman pratinjau, berupa gambar per halaman. Tombol "Pratinjau" ada di kartu Dokumen
  tiap konteks: detail pesanan UMKM (invoice), detail pesanan pabrik, Periksa pesanan EXIM, dan panel admin.
- Profil menyimpan data dokumen: NPWP, nomor izin KB, kantor pabean, rekening pencairan, jabatan, alamat kirim, detail usaha (`features/akun/profil.ts`).

## Belum ada

Backend pesanan dan stok atomik, webhook PJP sungguhan, form data kepabeanan di halaman Tambah lot (sekarang diisi dari detail pesanan),
kelas pembeli (Fair Access), alur sengketa dan refund, Demand Pool, simulasi hasil bersih untuk pabrik.

## Perintah

- `npm run dev` / `npm run build`
- `firebase deploy --only hosting --project kainara-id`
- `firebase deploy --only firestore:rules --project kainara-id`
