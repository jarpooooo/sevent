"use client";

import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { deleteField, doc, getDoc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import { CLOUD } from "../../lib/cloud/config";
import { plain } from "../../lib/cloud/store";
import { firebaseAuth, firestore } from "../../lib/firebase";
import { type CloudUserDoc, cloudState, setCloudState } from "./cloud-state";
import { login, logout, readSession, type Role } from "./session";

/**
 * Akun nyata (mode Firebase): Firebase Auth + dokumen `users/{uid}`. Berkas ini memuat Firebase, jadi hanya
 * diimpor secara malas (AuthSync, halaman masuk, dan keluar). Hook ringan ada di cloud-state.ts.
 */
let started = false;
let unsubDoc: (() => void) | undefined;

/** Selaraskan sesi lokal dengan Firebase Auth dan dokumen `users/{uid}`. Aman dipanggil berulang. */
export function startCloudAuth() {
  if (!CLOUD || started) return;
  started = true;
  onAuthStateChanged(firebaseAuth(), (u) => {
    unsubDoc?.();
    unsubDoc = undefined;
    if (!u) {
      setCloudState(null);
      if (readSession() && readSession()?.provider !== "demo") logout();
      return;
    }
    const prev = cloudState();
    setCloudState({ uid: u.uid, emailVerified: u.emailVerified, doc: prev && prev.uid === u.uid ? prev.doc : null });
    const ref = doc(firestore(), "users", u.uid);
    unsubDoc = onSnapshot(
      ref,
      (snap) => {
        const d = snap.exists() ? (plain(snap.data()) as CloudUserDoc) : null;
        const verified = firebaseAuth().currentUser?.emailVerified ?? u.emailVerified;
        setCloudState({ uid: u.uid, emailVerified: verified, doc: d });
        if (!d) return; // dokumen dibuat oleh alur daftar atau masuk
        void ensureProfileDoc(u.uid, d, u);
        const s = readSession();
        const name = d.name || u.displayName || u.email || "Pengguna";
        if (!s || s.uid !== u.uid || s.role !== d.role || s.name !== name) {
          login(d.role, { uid: u.uid, name, email: u.email ?? d.email, photoURL: u.photoURL ?? d.photoURL ?? undefined, provider: "firebase" });
        }
        if (verified && !d.emailVerifiedAt) void updateDoc(ref, { emailVerifiedAt: new Date().toISOString() }).catch(() => undefined);
      },
      (e) => console.warn("Firestore: membaca profil akun gagal", e),
    );
  });
}

/**
 * Setiap akun (UMKM, pabrik, Pengguna) punya dokumen `profiles/{uid}` sejak pertama masuk, berisi isian bawaan dari akunnya
 * (nama dan email). Jadi profil tersimpan di Firestore walau belum pernah menekan Simpan, dan Admin langsung melihat akunnya.
 */
const profilReady = new Set<string>();
async function ensureProfileDoc(uid: string, d: CloudUserDoc, u: User) {
  if (profilReady.has(uid) || d.role === "admin") return;
  profilReady.add(uid);
  try {
    const ref = doc(firestore(), "profiles", uid);
    if ((await getDoc(ref)).exists()) return;
    const email = u.email ?? d.email;
    await setDoc(ref, { person: d.name || u.displayName || email, business: "", phone: "", address: "", nib: "", docs: [], email, kota: "", provinsi: "" });
  } catch {
    profilReady.delete(uid); // coba lagi pada pembaruan berikutnya
  }
}

/** Pastikan dokumen akun ada (mis. akun dibuat dari Firebase Console); bila belum, dibuat sebagai Pengguna. */
async function ensureUserDoc(u: User): Promise<CloudUserDoc> {
  const ref = doc(firestore(), "users", u.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return plain(snap.data()) as CloudUserDoc;
  const d: CloudUserDoc = { role: "pengguna", name: u.displayName || u.email || "Pengguna", email: u.email ?? "", photoURL: u.photoURL ?? "", createdAt: new Date().toISOString() };
  await setDoc(ref, d);
  return d;
}

/** Profil yang dipakai halaman masuk untuk membuka sesi seketika, tanpa menunggu snapshot Firestore. */
export type CloudProfile = { role: Role; uid: string; name: string; email: string; photoURL?: string };

export async function cloudRegister(role: Exclude<Role, "admin">, name: string, email: string, password: string): Promise<CloudProfile> {
  const cred = await createUserWithEmailAndPassword(firebaseAuth(), email.trim(), password);
  await updateProfile(cred.user, { displayName: name.trim() });
  const d: CloudUserDoc = { role, name: name.trim(), email: email.trim().toLowerCase(), photoURL: "", createdAt: new Date().toISOString() };
  await setDoc(doc(firestore(), "users", cred.user.uid), d);
  await sendEmailVerification(cred.user).catch(() => undefined);
  return { role, uid: cred.user.uid, name: d.name, email: d.email };
}

export async function cloudLogin(email: string, password: string): Promise<CloudProfile> {
  const cred = await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password);
  const d = await ensureUserDoc(cred.user);
  return { role: d.role, uid: cred.user.uid, name: d.name || cred.user.displayName || d.email, email: d.email, photoURL: cred.user.photoURL ?? d.photoURL };
}

export async function cloudSignOut() {
  if (!CLOUD || !firebaseAuth().currentUser) return;
  await signOut(firebaseAuth());
}

export const cloudResetPassword = (email: string) => sendPasswordResetEmail(firebaseAuth(), email.trim());

export async function cloudResendVerification() {
  const u = firebaseAuth().currentUser;
  if (u) await sendEmailVerification(u);
}

/** Muat ulang status email dari Firebase Auth dan segarkan token supaya aturan Firestore melihat `email_verified`. */
export async function cloudRefreshVerification(): Promise<boolean> {
  const u = firebaseAuth().currentUser;
  if (!u) return false;
  await reload(u);
  await u.getIdToken(true);
  const cur = cloudState();
  if (cur) setCloudState({ ...cur, emailVerified: u.emailVerified });
  if (u.emailVerified) await updateDoc(doc(firestore(), "users", u.uid), { emailVerifiedAt: new Date().toISOString() }).catch(() => undefined);
  return u.emailVerified;
}

/** Tindakan Admin atas akun Pengguna (aturan Firestore hanya mengizinkan peran admin menulis kolom ini). */
export async function cloudAdminSetPengguna(id: string, status: "aktif" | "belum" | "ditangguhkan", reason: string) {
  const ref = doc(firestore(), "users", id);
  const now = new Date().toISOString();
  if (status === "aktif") await updateDoc(ref, { adminVerifiedAt: now, suspendedAt: deleteField(), suspendReason: deleteField() });
  else if (status === "belum") await updateDoc(ref, { adminVerifiedAt: deleteField(), emailVerifiedAt: deleteField(), suspendedAt: deleteField(), suspendReason: deleteField() });
  else await updateDoc(ref, { suspendedAt: now, suspendReason: reason });
}
