// Edge Function verifikasi email dengan kode 6 digit (Supabase, Deno).
//
// Alur: klien (login Firebase) memanggil dengan ID token Firebase di header Authorization.
//  - action "send"    : buat kode 6 digit, simpan hash-nya di tabel email_codes, kirim ke email di dalam token.
//  - action "confirm" : cocokkan kode; bila benar, tulis users/{uid}.emailVerifiedAt di Firestore (service account).
//  - action "demo"    : tandai akun demo/uji (daftar email di bawah) terverifikasi tanpa kode.
//
// Secret yang dibutuhkan (supabase secrets set ...):
//   FIREBASE_PROJECT_ID, FIREBASE_SERVICE_ACCOUNT (JSON kunci service account), BREVO_API_KEY, MAIL_FROM_EMAIL, MAIL_FROM_NAME
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY disediakan otomatis oleh Supabase.
// Deploy dengan --no-verify-jwt: token yang diperiksa adalah token Firebase, bukan token Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";
import { verifyEmailHtml, verifyEmailText } from "./email.ts";
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "npm:jose@5";

const PROJECT = Deno.env.get("FIREBASE_PROJECT_ID") ?? "";
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_GAP_MS = 60 * 1000;
const HOURLY_MAX = 5;
const ATTEMPT_MAX = 5;
// Akun demo dan uji yang dikecualikan dari kode (kata sandinya memang publik di halaman masuk).
const DEMO_EMAIL = /^kainara\.(umkm|pabrik|pengguna|admin)\.(demo|t1)@example\.com$/;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
const hashOf = (uid: string, code: string) => sha256(`${uid}:${code}:${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`);

function randomCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;
  return String(n).padStart(6, "0");
}

async function firebaseUser(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT });
    const uid = String(payload.sub ?? "");
    const email = String(payload.email ?? "").toLowerCase();
    return uid && email ? { uid, email, emailVerified: payload.email_verified === true } : null;
  } catch {
    return null;
  }
}

/** Token akses Google untuk menulis Firestore dengan service account (melewati rules, hanya dari fungsi ini). */
// token Google berlaku 1 jam: pakai ulang selama instance fungsi masih hangat (hemat satu putaran jaringan dan tanda tangan RSA)
let cachedToken: { value: string; until: number } | null = null;
async function googleAccessToken() {
  if (cachedToken && cachedToken.until > Date.now()) return cachedToken.value;
  const sa = JSON.parse(Deno.env.get("FIREBASE_SERVICE_ACCOUNT") ?? "{}");
  const key = await importPKCS8(String(sa.private_key), "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/datastore" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt()
    .setExpirationTime("55m")
    .sign(key);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("token google gagal");
  cachedToken = { value: String(j.access_token), until: Date.now() + Math.max(60, Number(j.expires_in ?? 3600) - 300) * 1000 };
  return cachedToken.value;
}

async function markVerified(uid: string) {
  const token = await googleAccessToken();
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/users/${encodeURIComponent(uid)}?updateMask.fieldPaths=emailVerifiedAt&currentDocument.exists=true`;
  const r = await fetch(url, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { emailVerifiedAt: { stringValue: new Date().toISOString() } } }),
  });
  if (!r.ok) throw new Error("tulis Firestore gagal");
}

async function sendMail(to: string, code: string) {
  const key = Deno.env.get("BREVO_API_KEY");
  const fromEmail = Deno.env.get("MAIL_FROM_EMAIL");
  if (!key || !fromEmail) throw new Error("pengirim email belum diatur");
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: fromEmail, name: Deno.env.get("MAIL_FROM_NAME") ?? "Kainara" },
      to: [{ email: to }],
      subject: `Kode verifikasi Kainara: ${code}`,
      textContent: verifyEmailText(code),
      htmlContent: verifyEmailHtml(code),
    }),
  });
  if (!r.ok) throw new Error(`kirim email gagal ${r.status}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Metode tidak didukung." }, 405);
  const user = await firebaseUser(req);
  if (!user) return json({ error: "Sesi tidak valid. Masuk lagi lalu coba." }, 401);

  let body: { action?: string; code?: string } = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "Permintaan tidak valid." }, 400);
  }

  try {
    if (body.action === "demo") {
      if (!DEMO_EMAIL.test(user.email)) return json({ error: "Bukan akun demo." }, 403);
      await markVerified(user.uid);
      return json({ ok: true });
    }

    if (body.action === "send") {
      const now = Date.now();
      const { data: row } = await db.from("email_codes").select("*").eq("uid", user.uid).maybeSingle();
      let sends = 1;
      let windowStart = new Date(now).toISOString();
      if (row) {
        const since = now - new Date(row.sent_at).getTime();
        if (since < RESEND_GAP_MS) return json({ error: `Tunggu ${Math.ceil((RESEND_GAP_MS - since) / 1000)} detik sebelum kirim ulang.`, wait: Math.ceil((RESEND_GAP_MS - since) / 1000) }, 429);
        if (now - new Date(row.window_start).getTime() < 3_600_000) {
          if (row.sends >= HOURLY_MAX) return json({ error: "Terlalu banyak permintaan kode. Coba lagi dalam satu jam." }, 429);
          sends = row.sends + 1;
          windowStart = row.window_start;
        }
      }
      const code = randomCode();
      const { error } = await db.from("email_codes").upsert({
        uid: user.uid,
        code_hash: await hashOf(user.uid, code),
        expires_at: new Date(now + CODE_TTL_MS).toISOString(),
        attempts: 0,
        sent_at: new Date(now).toISOString(),
        window_start: windowStart,
        sends,
      });
      if (error) throw new Error("simpan kode gagal");
      await sendMail(user.email, code);
      return json({ ok: true, wait: RESEND_GAP_MS / 1000 });
    }

    if (body.action === "confirm") {
      const code = String(body.code ?? "").replace(/\D/g, "");
      if (code.length !== 6) return json({ error: "Masukkan 6 angka kode." }, 400);
      const { data: row } = await db.from("email_codes").select("*").eq("uid", user.uid).maybeSingle();
      if (!row || !row.code_hash) return json({ error: "Belum ada kode. Kirim kode dulu." }, 400);
      if (new Date(row.expires_at).getTime() < Date.now()) return json({ error: "Kode sudah kedaluwarsa. Kirim kode baru." }, 400);
      if (row.attempts >= ATTEMPT_MAX) return json({ error: "Terlalu banyak percobaan. Kirim kode baru." }, 429);
      if ((await hashOf(user.uid, code)) !== row.code_hash) {
        await db.from("email_codes").update({ attempts: row.attempts + 1 }).eq("uid", user.uid);
        return json({ error: "Kode tidak cocok. Periksa lagi 6 angka di emailmu." }, 400);
      }
      await markVerified(user.uid);
      await db.from("email_codes").update({ code_hash: null, expires_at: new Date(0).toISOString() }).eq("uid", user.uid);
      return json({ ok: true });
    }

    return json({ error: "Aksi tidak dikenal." }, 400);
  } catch (e) {
    console.error(String(e));
    return json({ error: "Layanan verifikasi sedang bermasalah. Coba lagi sebentar." }, 500);
  }
});
