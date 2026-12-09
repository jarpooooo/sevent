"use client";

import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { deleteField, doc, getDoc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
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
  if (started) return;
  started = true;
  onAuthStateChanged(firebaseAuth(), (u) => {
    unsubDoc?.();
    unsubDoc = undefined;
    if (!u) {
      setCloudState(null);
      if (readSession()) logout();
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
export type CloudProfile = { role: Role; uid: string; name: string; email: string; photoURL?: string; verified: boolean };

export async function cloudRegister(role: Exclude<Role, "admin">, name: string, email: string, password: string): Promise<CloudProfile> {
  const cleanName = name.trim().slice(0, 120);
  const cred = await createUserWithEmailAndPassword(firebaseAuth(), email.trim(), password);
  try {
    await updateProfile(cred.user, { displayName: cleanName });
    const d: CloudUserDoc = { role, name: cleanName, email: email.trim().toLowerCase(), photoURL: "", createdAt: new Date().toISOString() };
    await setDoc(doc(firestore(), "users", cred.user.uid), d);
    return { role, uid: cred.user.uid, name: d.name, email: d.email, verified: false };
  } catch (err) {
    // Hindari akun Auth yatim tanpa dokumen users/{uid} bila setDoc gagal
    await cred.user.delete().catch(() => undefined);
    throw err;
  }
}

export async function cloudLogin(email: string, password: string): Promise<CloudProfile> {
  const cred = await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password);
  const d = await ensureUserDoc(cred.user);
  const verified = !d.suspendedAt && !!(d.emailVerifiedAt || d.adminVerifiedAt || cred.user.emailVerified);
  return { role: d.role, uid: cred.user.uid, name: d.name || cred.user.displayName || d.email, email: d.email, photoURL: cred.user.photoURL ?? d.photoURL, verified };
}

export async function cloudSignOut() {
  if (!firebaseAuth().currentUser) return;
  await signOut(firebaseAuth());
}

export const cloudResetPassword = (email: string) => sendPasswordResetEmail(firebaseAuth(), email.trim());

const VERIFY_URL = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "").replace(/\/(rest|storage)\/v1$/, "")}/functions/v1/verify-email`;

/** Panggil Edge Function verifikasi dengan ID token Firebase. Galat dari server dilempar sebagai Error berisi pesan yang siap tampil. */
async function callVerify(action: "send" | "confirm" | "demo", code?: string): Promise<{ wait?: number }> {
  const u = firebaseAuth().currentUser;
  if (!u) throw new Error("Masuk dulu untuk verifikasi.");
  if (!VERIFY_URL.startsWith("http")) throw new Error("Layanan verifikasi belum diatur.");
  let res: Response;
  try {
    res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await u.getIdToken()}` },
      body: JSON.stringify({ action, code }),
    });
  } catch {
    throw new Error("Tidak bisa terhubung ke layanan verifikasi. Periksa koneksimu.");
  }
  const j = (await res.json().catch(() => ({}))) as { error?: string; wait?: number };
  if (!res.ok) throw Object.assign(new Error(j.error ?? "Verifikasi gagal. Coba lagi."), { wait: j.wait });
  return j;
}

/** Kirim kode 6 digit ke email akun. Mengembalikan detik tunggu sebelum boleh kirim ulang. */
export async function requestEmailCode(): Promise<number> {
  const r = await callVerify("send");
  return r.wait ?? 60;
}

/** Cocokkan kode. Bila benar, server menandai akun; dokumen `users/{uid}` berubah dan status sesi ikut terbarui lewat snapshot. */
export async function confirmEmailCode(code: string): Promise<void> {
  await callVerify("confirm", code);
}

/** Akun demo dan uji: ditandai terverifikasi tanpa kode (server hanya menerima daftar email demo). */
export async function demoVerify(): Promise<void> {
  await callVerify("demo");
}

/** Tindakan Admin atas akun Pengguna (aturan Firestore hanya mengizinkan peran admin menulis kolom ini). */
export async function cloudAdminSetPengguna(id: string, status: "aktif" | "belum" | "ditangguhkan", reason: string) {
  const ref = doc(firestore(), "users", id);
  const now = new Date().toISOString();
  if (status === "aktif") await updateDoc(ref, { emailVerifiedAt: now, adminVerifiedAt: now, suspendedAt: deleteField(), suspendReason: deleteField() });
  else if (status === "belum") await updateDoc(ref, { adminVerifiedAt: deleteField(), emailVerifiedAt: deleteField(), suspendedAt: deleteField(), suspendReason: deleteField() });
  else await updateDoc(ref, { suspendedAt: now, suspendReason: reason });
}
