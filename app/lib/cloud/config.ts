/**
 * Backend: selalu Firebase. Akun asli (Auth) dan data di Firestore; tidak ada lagi mode demo lokal.
 * Konstanta ini dipertahankan agar sisa percabangan lama tetap terbaca selama dibersihkan bertahap.
 */
export const CLOUD = true as boolean;
