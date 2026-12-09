# Backend Firebase Kainara

Aplikasi ini static export (tanpa server), jadi backend = Firebase di sisi klien + aturan keamanan Firestore.

## Mode
Firebase adalah mode bawaan: akun asli (Auth) dan data di Firestore. Akun demo juga akun asli di Firebase (`app/features/auth/demo-akun.ts`, tombol di halaman masuk). Mode demo lokal sudah dihapus: aplikasi selalu memakai Firebase.

Pintu data: `app/lib/cloud/store.ts` (`makeDataStore`). Modul yang sudah pindah memakainya; sisanya masih `makeStore` (localStorage).

## Status modul
Semua modul sudah punya cabang Firestore (aturan sudah di-deploy ke `kainara-id`):
| Modul | Koleksi |
|---|---|
| Akun, profil usaha, bukti usaha | `users`, `profiles`, `bukti` |
| Workshop dan tiket | `workshops` (penghitung `sold`), `workshop_tickets` |
| Produk dan pesanan produk | `products` (penghitung `held`), `product_orders` |
| Lot pabrik, data kepabeanan, pesanan lot | `lots` (penghitung `held`), `lot_docs`, `orders` |
| Ulasan produk dan balasan | `product_reviews` (id = id pesanan), `review_replies` |
| Notifikasi, pesan Kontak, permintaan Perca gratis | `notifications`, `messages`, `connect_requests` |
| Panel admin | membaca `users`, `profiles`, `orders`, dll lewat peran admin; tanpa baris contoh |

Pesanan produk dan tiket berbayar membawa batas bayar 15 menit (`expiresMs`). Tanpa server, pembatalan otomatis dijalankan klien pembeli dan penjual saat aplikasi terbuka (`AutoExpire` di navbar), dan aturan Firestore memeriksa bahwa batas bayar sekitar 15 menit dari waktu server serta menolak pembayaran setelah batas.

Mode Firebase tidak memuat data contoh sama sekali. Detail lot memakai halaman `/katalog/lihat?s=slug` karena lot baru tidak ada saat build.

Alur lot: pabrik menambah lot dan lot langsung "tayang" di katalog, tanpa persetujuan Admin.

## Langkah di Firebase Console
1. Authentication > Sign-in method: aktifkan Email/Password dan Google. Tambah domain hosting ke Authorized domains.
2. Buat akun admin: daftar sebagai peran apa saja, lalu di Firestore ubah `users/{uid}.role` menjadi `admin` (tidak bisa dari klien).
3. Deploy aturan: `firebase deploy --only firestore:rules`.
4. Isi `.env.local` dari `.env.example`, `npm run build`, `firebase deploy --only hosting`.

## Foto (Supabase)
Buat bucket publik (wajib berstatus Public; bila tidak, semua foto konten rusak) (mis. `kainara-assets`), beri policy INSERT untuk `anon` pada `storage.objects` untuk bucket itu, isi tiga variabel `NEXT_PUBLIC_SUPABASE_*` (URL cukup `https://<ref>.supabase.co`). Unggah tidak memakai upsert, jadi policy UPDATE tidak diperlukan. Foto konten bawaan (lot, produk, workshop, lapangan) ada di folder `konten/` bucket yang sama; bila variabel Supabase kosong, kode memakai berkas di `/images`. Bukti usaha (mode Firebase) diunggah ke `bukti/<uid>/<nama-acak>`: bucket publik, tetapi alamatnya acak 128 bit dan hanya tercatat di dokumen Firestore `bukti` (dibaca pemilik dan Admin), dan bucket tidak punya policy SELECT sehingga tidak bisa didaftar. Berkas lama tidak terhapus saat bukti diganti (tidak ada policy DELETE).

## Batasan (tanpa Cloud Functions)
Pembayaran masih simulasi di klien. Stok dan kuota perlu transaksi Firestore. Dokumen resmi tidak dibuat di server.

## Verifikasi email dengan kode 6 digit (Pengguna dan UMKM)

Pengguna dan UMKM wajib verifikasi email sebelum memakai fitur transaksi (Pengguna: beli tiket dan produk; UMKM: buat workshop, jual produk, pesan lot). Pabrik dan Admin tidak. Akun Google langsung terverifikasi (token `email_verified`).

Alur: halaman `/verifikasi` memanggil Edge Function Supabase `verify-email` (`supabase/functions/verify-email/index.ts`) dengan ID token Firebase.
- `send`: kode 6 digit acak, disimpan sebagai hash di tabel `email_codes` (migrasi `supabase/migrations/20261202000000_email_codes.sql`), berlaku 10 menit, jeda 60 detik, maksimal 5 kirim per jam.
- `confirm`: maksimal 5 percobaan. Bila cocok, fungsi menulis `users/{uid}.emailVerifiedAt` lewat Firestore REST dengan service account. Klien tidak bisa menulis kolom itu sendiri, dan `verified()` di `firestore.rules` membacanya.
- `demo`: hanya untuk email demo dan uji (`kainara.(umkm|pabrik|pengguna|admin).(demo|t1)@example.com`), dipanggil otomatis oleh tombol "Masuk sebagai ...".

Pemasangan (sekali):
1. Jalankan migrasi `email_codes` di Supabase (SQL editor atau `npx supabase db push`).
2. `npx supabase secrets set FIREBASE_PROJECT_ID=... FIREBASE_SERVICE_ACCOUNT="$(cat kunci.json)" BREVO_API_KEY=... MAIL_FROM_EMAIL=alamat-pengirim-terverifikasi MAIL_FROM_NAME=Kainara`.
3. `npx supabase functions deploy verify-email --no-verify-jwt` (token yang diperiksa adalah token Firebase).
4. Deploy `firestore.rules`, lalu build dan deploy hosting. Klien memakai `NEXT_PUBLIC_SUPABASE_URL` yang sudah ada.

Akun UMKM lama yang belum terverifikasi terkunci sampai verifikasi kode (atau disetujui Admin lewat panel).

### Dua status akun (aturan final)
- **Email** (Pengguna, UMKM, Pabrik; admin tidak): kode 6 digit atau akun Google. Selama belum, seluruh situs tertutup jendela kunci (`EmailGate`, tidak bisa ditutup) dan rules menolak semua penulisan transaksi (`verified()`).
- **Admin** (UMKM dan Pabrik saja; Pengguna tidak): `profiles/{uid}.approvedAt` diberi admin dari panel. Tanpanya UMKM tidak bisa membuat workshop, produk, pesanan lot, atau permintaan Connect, dan Pabrik tidak bisa menambah lot (`approved()`). Mengubah data verifikasi di profil mencabut persetujuan sampai admin menyetujui lagi.
- Akun demo dan uji (`kainara.*.(demo|t1)@example.com`) sudah ditandai dua-duanya.

## Pembayaran Midtrans (Snap)

Fungsi: `supabase/functions/midtrans`. Klien (`app/lib/midtrans.ts`) hanya membuka Snap; jumlah dan status diatur server.

1. `create`: server membaca tagihan dari Firestore (tiket workshop, pesanan produk, pesanan lot), memastikan pemanggil adalah pembelinya, lalu membuat transaksi Snap. `order_id` = `jenis.id.waktu`.
2. Notifikasi Midtrans: tanda tangan SHA512 diperiksa, status dikonfirmasi ulang ke API Midtrans, jumlahnya dicocokkan dengan dokumen, baru status ditulis lunas lewat service account dan notifikasi dikirim.
3. `sync`: dipanggil klien setelah Snap ditutup, supaya status berubah walau webhook belum sampai.

Secret (Supabase): `MIDTRANS_SERVER_KEY`, `MIDTRANS_PRODUCTION` (`true` untuk produksi). `FIREBASE_*` sudah ada dari verify-email.
Env klien: `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, `NEXT_PUBLIC_MIDTRANS_PRODUCTION`.
Deploy: `supabase functions deploy midtrans --no-verify-jwt`.
URL notifikasi di dashboard Midtrans (Settings > Payment > Notification URL): `https://<project-ref>.supabase.co/functions/v1/midtrans`.
