import {
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import type { Role } from "./session";
import { PENDING_ROLE_KEY } from "./google-auth-keys";
import { firebaseAuth, firestore } from "../../lib/firebase";

/**
 * Login Google lewat Firebase Auth (proyek kainara-id).
 * Peran disimpan di Firestore (users/{uid}) saat login pertama dan tidak bisa diubah klien
 * (lihat firestore.rules). Login berikutnya membaca peran yang tersimpan.
 */
export type GoogleLogin = {
  uid: string;
  role: Role;
  name: string;
  email: string;
  photoURL?: string;
  created: boolean;
};

function makeProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

function parseGoogleRole(v: unknown, fallback: Role): Role {
  return v === "pabrik" || v === "pengguna" || v === "umkm" ? v : fallback;
}

function parseStoredRole(v: unknown, fallback: Role): Role {
  return v === "admin" || v === "pabrik" || v === "pengguna" || v === "umkm" ? v : fallback;
}

async function hydrateProfile(u: User, chosen: Role): Promise<GoogleLogin> {
  const name = (u.displayName || u.email || "Pengguna").slice(0, 120);
  const email = u.email ?? "";
  const photoURL = u.photoURL ?? undefined;

  try {
    const ref = doc(firestore(), "users", u.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const stored = snap.data().role;
      return {
        uid: u.uid,
        role: parseStoredRole(stored, chosen),
        name,
        email,
        photoURL,
        created: false,
      };
    }
    await setDoc(ref, {
      role: chosen,
      name,
      email,
      photoURL: photoURL ?? "",
      createdAt: new Date().toISOString(),
    });
    return { uid: u.uid, role: chosen, name, email, photoURL, created: true };
  } catch (err) {
    // Jangan lanjutkan sesi tanpa dokumen users/{uid} (bisa memicu halaman menggantung dan permission-denied)
    await signOut(firebaseAuth()).catch(() => undefined);
    throw err;
  }
}

/**
 * Masuk dengan Google via pop-up. Bila pop-up diblokir browser (mis. mobile WebView),
 * otomatis beralih ke signInWithRedirect dan mengembalikan null.
 */
export async function signInWithGoogle(chosen: Role): Promise<GoogleLogin | null> {
  const auth = firebaseAuth();
  const provider = makeProvider();
  try {
    const cred = await signInWithPopup(auth, provider);
    return await hydrateProfile(cred.user, chosen);
  } catch (e) {
    const code = typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
    if (code === "auth/popup-blocked") {
      window.sessionStorage.setItem(PENDING_ROLE_KEY, chosen);
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw e;
  }
}

/** Selesaikan alur login Google bila sebelumnya dialihkan lewat signInWithRedirect. */
export async function completeGoogleRedirect(): Promise<GoogleLogin | null> {
  const saved = window.sessionStorage.getItem(PENDING_ROLE_KEY);
  try {
    const cred = await getRedirectResult(firebaseAuth());
    if (!cred) return null;
    const chosen = parseGoogleRole(saved, "umkm");
    return await hydrateProfile(cred.user, chosen);
  } finally {
    window.sessionStorage.removeItem(PENDING_ROLE_KEY);
  }
}

export async function signOutFirebase() {
  await signOut(firebaseAuth());
}

/** Pesan galat yang bisa dibaca pengguna. */
export function authErrorMessage(e: unknown): string {
  const code = typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Jendela Google ditutup sebelum selesai. Silakan coba lagi.";
    case "auth/popup-blocked":
      return "Browser memblokir jendela pop-up. Mengalihkan ke halaman masuk Google...";
    case "auth/operation-not-allowed":
      return "Cara masuk ini belum bisa dipakai. Pilih cara lain atau hubungi admin Kainara.";
    case "auth/unauthorized-domain":
      return "Masuk dari alamat situs ini belum diizinkan. Hubungi admin Kainara.";
    case "auth/network-request-failed":
      return "Koneksi internet terganggu saat menghubungi Google. Coba lagi.";
    case "auth/account-exists-with-different-credential":
      return "Email ini sudah terdaftar dengan metode masuk lain.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau kata sandi salah.";
    case "auth/invalid-email":
      return "Format email belum benar.";
    case "auth/email-already-in-use":
      return "Email ini sudah terdaftar. Silakan masuk.";
    case "auth/weak-password":
      return "Kata sandi terlalu lemah. Pakai minimal 8 karakter.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
    case "auth/user-disabled":
      return "Akun ini dinonaktifkan.";
    case "permission-denied":
      return "Profilmu belum bisa disimpan. Coba lagi, atau hubungi admin Kainara bila masih gagal.";
    default:
      return "Belum berhasil masuk. Coba lagi.";
  }
}
