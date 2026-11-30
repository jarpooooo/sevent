import type { Role } from "./session";

/**
 * Akun demo: akun asli di Firebase Auth dan Firestore (bukan simulasi lokal), jadi datanya sama dengan data nyata.
 * Kata sandinya sengaja tampil di halaman masuk supaya siapa pun bisa mencoba; jangan menyimpan data pribadi di akun ini.
 */
export const DEMO_PW = "UjiKainara123";
export const DEMO_AKUN: { role: Role; label: string; email: string }[] = [
  { role: "umkm", label: "UMKM", email: "kainara.umkm.t1@example.com" },
  { role: "pabrik", label: "Pabrik", email: "kainara.pabrik.t1@example.com" },
  { role: "pengguna", label: "Pengguna", email: "kainara.pengguna.demo@example.com" },
  { role: "admin", label: "Admin", email: "kainara.admin.t1@example.com" },
];
