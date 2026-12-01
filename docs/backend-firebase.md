# Backend Firebase Kainara

Aplikasi ini static export (tanpa server), jadi backend = Firebase di sisi klien + aturan keamanan Firestore.

## Mode
Firebase adalah mode bawaan: akun asli (Auth) dan data di Firestore. Akun demo juga akun asli di Firebase (`app/features/auth/demo-akun.ts`, tombol di halaman masuk). `NEXT_PUBLIC_BACKEND=demo` hanya untuk uji lokal tanpa Firebase (data di localStorage).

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
4. Isi `.env.local` dari `.env.example`, set `NEXT_PUBLIC_BACKEND=firebase`, `npm run build`, `firebase deploy --only hosting`.

## Foto (Supabase)
Buat bucket publik (wajib berstatus Public; bila tidak, semua foto konten rusak) (mis. `kainara-assets`), beri policy INSERT untuk `anon` pada `storage.objects` untuk bucket itu, isi tiga variabel `NEXT_PUBLIC_SUPABASE_*` (URL cukup `https://<ref>.supabase.co`). Unggah tidak memakai upsert, jadi policy UPDATE tidak diperlukan. Foto konten bawaan (lot, produk, workshop, lapangan) ada di folder `konten/` bucket yang sama; bila variabel Supabase kosong, kode memakai berkas di `/images`. Bukti usaha (mode Firebase) diunggah ke `bukti/<uid>/<nama-acak>`: bucket publik, tetapi alamatnya acak 128 bit dan hanya tercatat di dokumen Firestore `bukti` (dibaca pemilik dan Admin), dan bucket tidak punya policy SELECT sehingga tidak bisa didaftar. Berkas lama tidak terhapus saat bukti diganti (tidak ada policy DELETE).

## Batasan (tanpa Cloud Functions)
Pembayaran masih simulasi di klien. Stok dan kuota perlu transaksi Firestore. Dokumen resmi tidak dibuat di server.
