/**
 * Mode backend, dipilih saat build. Bawaannya Firebase: akun asli (Auth) dan data di Firestore.
 * `NEXT_PUBLIC_BACKEND=demo` hanya untuk uji lokal tanpa Firebase (data di localStorage).
 */
export const CLOUD = process.env.NEXT_PUBLIC_BACKEND !== "demo";
