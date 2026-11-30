/**
 * Mode backend. NEXT_PUBLIC_BACKEND=firebase menyalakan akun dan data nyata di Firebase (proyek kainara-id).
 * Selain itu aplikasi berjalan dalam mode demo lokal: semua data di localStorage browser, tanpa server.
 * Nilainya dibaca saat build, jadi ubah .env.local lalu jalankan ulang `npm run dev` atau `npm run build`.
 */
export const CLOUD = process.env.NEXT_PUBLIC_BACKEND === "firebase";
