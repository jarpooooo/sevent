// Edge Function pembayaran Midtrans (Snap) untuk Kainara (Supabase, Deno).
//
// Tiga pintu masuk, satu URL:
//  1. { action: "create", kind, id }  header Authorization: token Firebase. Membuat transaksi Snap dan mengembalikan token-nya.
//     Jumlah ditentukan dari dokumen di Firestore, bukan dari klien.
//  2. { action: "sync", kind, id }    header Authorization: token Firebase. Menanyakan status ke Midtrans lalu menerapkannya
//     (dipanggil setelah Snap selesai, supaya status berubah walau webhook belum sampai).
//  3. Notifikasi Midtrans (body berisi signature_key). Tanda tangan diperiksa, lalu status dikonfirmasi ulang ke API Midtrans.
//
// Secret (supabase secrets set ...):
//   MIDTRANS_SERVER_KEY, MIDTRANS_PRODUCTION ("true" untuk produksi; selain itu sandbox),
//   FIREBASE_PROJECT_ID, FIREBASE_SERVICE_ACCOUNT (sudah ada dari verify-email)
// Deploy dengan --no-verify-jwt: pemanggil adalah Firebase (token Firebase) dan Midtrans (tanpa token).
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "npm:jose@5";

const PROJECT = Deno.env.get("FIREBASE_PROJECT_ID") ?? "";
const SERVER_KEY = Deno.env.get("MIDTRANS_SERVER_KEY") ?? "";
const PROD = Deno.env.get("MIDTRANS_PRODUCTION") === "true";
const SNAP_URL = PROD ? "https://app.midtrans.com/snap/v1/transactions" : "https://app.sandbox.midtrans.com/snap/v1/transactions";
const API_URL = PROD ? "https://api.midtrans.com/v2" : "https://api.sandbox.midtrans.com/v2";
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Kind = "workshop" | "produk" | "lot";
const COLLECTION: Record<Kind, string> = { workshop: "workshop_tickets", produk: "product_orders", lot: "orders" };
const isKind = (k: unknown): k is Kind => k === "workshop" || k === "produk" || k === "lot";

/* ---------- Firestore (service account) ---------- */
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

type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { mapValue: { fields?: Record<string, FsValue> } }
  | { arrayValue: { values?: FsValue[] } };

function decode(v: FsValue | undefined): unknown {
  if (v == null) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, decode(x)]));
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(decode);
  return null;
}

type DocRecord = Record<string, unknown>;
type DocWithMeta = { data: DocRecord; updateTime?: string };
const decodeDoc = (d: { fields?: Record<string, FsValue> }): DocRecord =>
  Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, x]) => [k, decode(x)]));

async function readDoc(token: string, kind: Kind, id: string): Promise<DocWithMeta | null> {
  const r = await fetch(`${FS}/${COLLECTION[kind]}/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`baca dokumen gagal ${r.status}`);
  const raw = (await r.json()) as { fields?: Record<string, FsValue>; updateTime?: string };
  return { data: decodeDoc(raw), updateTime: raw.updateTime };
}

async function patchDoc(token: string, kind: Kind, id: string, fields: Record<string, FsValue>, updateTime?: string): Promise<boolean> {
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const cond = updateTime ? `currentDocument.updateTime=${encodeURIComponent(updateTime)}` : "currentDocument.exists=true";
  const r = await fetch(`${FS}/${COLLECTION[kind]}/${encodeURIComponent(id)}?${mask}&${cond}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });
  if (updateTime && (r.status === 400 || r.status === 409 || r.status === 412)) return false;
  if (!r.ok) throw new Error(`tulis dokumen gagal ${r.status}`);
  return true;
}

async function notify(token: string, to: string, t: string, d: string, href: string) {
  if (!to) return;
  await fetch(`${FS}/notifications`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { to: { stringValue: to }, t: { stringValue: t }, d: { stringValue: d }, href: { stringValue: href }, at: { stringValue: new Date().toISOString() } } }),
  }).catch(() => {});
}

const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;

/* ---------- Tagihan: dibaca dari dokumen, bukan dari klien ---------- */
type Bill = { buyerId: string; sellerId: string; amount: number; title: string; email: string; name: string; open: boolean; expiresMs?: number };
const str = (v: unknown, fb = "") => (typeof v === "string" ? v : fb);
const numOf = (v: unknown, fb = 0) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v ?? fb) || fb);

function billOf(kind: Kind, id: string, d: DocRecord): Bill {
  const exp = typeof d.expiresMs === "number" ? d.expiresMs : undefined;
  if (kind === "workshop") {
    return {
      buyerId: str(d.userId),
      sellerId: str(d.ownerId),
      amount: numOf(d.amount) * numOf(d.qty, 1),
      title: `Tiket workshop ${id}`,
      email: str(d.email),
      name: str(d.name),
      open: d.status === "menunggu",
      expiresMs: exp,
    };
  }
  if (kind === "produk") {
    return {
      buyerId: str(d.buyerId),
      sellerId: str(d.sellerId),
      amount: numOf(d.amount),
      title: str(d.title, "Produk"),
      email: str(d.email),
      name: str(d.name),
      open: d.status === "menunggu",
      expiresMs: exp,
    };
  }
  const buyer = (d.buyer && typeof d.buyer === "object" ? (d.buyer as DocRecord) : {}) as DocRecord;
  return {
    buyerId: str(d.buyerId),
    sellerId: str(d.sellerId),
    amount: numOf(d.qty) * numOf(d.price),
    title: str(d.title, "Lot"),
    email: str(buyer.email),
    name: str(buyer.business) || str(buyer.person),
    open: d.status === 0 && !d.cancelledAt,
    expiresMs: exp,
  };
}

/** Tandai lunas (idempoten & optimistic-locked pakai updateTime). */
async function applyPaid(token: string, kind: Kind, id: string, st: MtStatus): Promise<"paid" | "already" | "closed" | "missing"> {
  const doc = await readDoc(token, kind, id);
  if (!doc) return "missing";
  const d = doc.data;
  const paidNow = new Date().toISOString();
  const m = methodOf(st);
  const how: Record<string, FsValue> = { payMethod: { stringValue: m.label }, payRef: { stringValue: m.ref }, mtTransactionId: { stringValue: st.transaction_id ?? "" } };
  // sudah lunas: deteksi potensi bayar ganda (transaction_id berbeda), atau lengkapi cara bayar bila kosong
  const backfill = async () => {
    const prevTid = str(d.mtTransactionId);
    if (prevTid && st.transaction_id && prevTid !== st.transaction_id && !d.refundNeeded) {
      await patchDoc(token, kind, id, { refundNeeded: { booleanValue: true } });
      await notify(token, "admin", "Terdeteksi pembayaran ganda", `${kind} ${id}, ${rupiah(billOf(kind, id, d).amount)} via ${m.label}. Perlu pengembalian dana transaksi ganda.`, "/admin/pesanan");
    } else if (!d.payMethod) {
      await patchDoc(token, kind, id, how);
    }
    return "already" as const;
  };
  // uang sudah masuk tapi tagihan sudah batal (mis. lewat batas bayar): tandai supaya admin mengembalikan dananya
  const closed = async () => {
    if (!d.refundNeeded) {
      await patchDoc(token, kind, id, { ...how, refundNeeded: { booleanValue: true } });
      await notify(token, "admin", "Pembayaran masuk untuk tagihan yang sudah batal", `${kind} ${id}, ${rupiah(billOf(kind, id, d).amount)} via ${m.label}. Perlu pengembalian dana lewat dashboard Midtrans.`, "/admin/pesanan");
    }
    return "closed" as const;
  };
  let committed = false;
  if (kind === "lot") {
    if (numOf(d.status) >= 1) return backfill();
    if (d.status !== 0 || d.cancelledAt) return closed();
    committed = await patchDoc(token, kind, id, { status: { integerValue: "1" }, paidAt: { stringValue: paidNow }, ...how }, doc.updateTime);
  } else {
    if (d.status === "lunas" || d.status === "terdaftar" || d.status === "dikonfirmasi" || d.status === "dikemas" || d.status === "dikirim" || d.status === "diterima") return backfill();
    if (d.status !== "menunggu") return closed();
    committed = await patchDoc(token, kind, id, { status: { stringValue: "lunas" }, paidAt: { stringValue: paidNow }, ...how }, doc.updateTime);
  }
  // Jika updateTime berubah bersamaan (webhook + sync atau batal bersamaan), baca ulang agar tidak dobel notifikasi / menimpa pembatalan
  if (!committed) return applyPaid(token, kind, id, st);
  const b = billOf(kind, id, d);
  if (kind === "workshop") {
    await notify(token, b.buyerId, "Pembayaran berhasil", `${rupiah(b.amount)} untuk ${str(d.workshopTitle, "workshop")}. Tiket ${id} sudah terbit.`, `/dokumen?id=${encodeURIComponent(id)}&jenis=nota-workshop`);
    await notify(token, b.sellerId, "Pembayaran tiket masuk", `${b.name} membayar ${rupiah(b.amount)} untuk tiket ${id}.`, `/pendapatan/detail?jenis=workshop&id=${id}`);
  } else if (kind === "produk") {
    await notify(token, b.buyerId, "Pembayaran berhasil", `${rupiah(b.amount)} untuk ${b.title}. Penjual menyiapkan pesananmu.`, `/dokumen?id=${encodeURIComponent(id)}&jenis=nota-produk`);
    await notify(token, b.sellerId, "Pesanan produk dibayar", `${b.name} membayar ${rupiah(b.amount)} untuk ${b.title}.`, `/pendapatan/detail?jenis=produk&id=${id}`);
  } else {
    await notify(token, b.buyerId, "Pembayaran berhasil", `${rupiah(b.amount)} untuk ${b.title}. Pabrik menyiapkan lotmu.`, `/pesanan-saya/detail?id=${id}`);
    await notify(token, b.sellerId, "Pembayaran pesanan masuk", `${b.name || "UMKM"} membayar pesanan ${id}. Siapkan lotnya.`, `/pesanan-masuk/detail?id=${id}`);
  }
  return "paid";
}

/* ---------- Midtrans ---------- */
const basic = () => `Basic ${btoa(`${SERVER_KEY}:`)}`;
const orderIdOf = (kind: Kind, id: string) => `${kind}.${id}.${Date.now().toString(36)}`;
function parseOrderId(orderId: string): { kind: Kind; id: string } | null {
  const a = orderId.indexOf(".");
  const z = orderId.lastIndexOf(".");
  if (a < 1 || z <= a) return null;
  const kind = orderId.slice(0, a);
  return isKind(kind) ? { kind, id: orderId.slice(a + 1, z) } : null;
}

async function sha512(text: string) {
  const buf = await crypto.subtle.digest("SHA-512", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

type MtStatus = {
  transaction_status?: string; fraud_status?: string; gross_amount?: string; order_id?: string; status_code?: string;
  transaction_id?: string; payment_type?: string; bank?: string; acquirer?: string; issuer?: string; store?: string;
  va_numbers?: { bank?: string; va_number?: string }[]; permata_va_number?: string; bill_key?: string; biller_code?: string;
  card_type?: string; masked_card?: string;
};

const BANK = (b?: string) => (b ? b.toUpperCase() : "bank");
/** Nama cara bayar yang dipakai pembeli, untuk ditampilkan di nota dan invoice. */
function methodOf(s: MtStatus): { label: string; ref: string } {
  const tid = s.transaction_id ?? "";
  switch (s.payment_type) {
    case "bank_transfer": {
      const va = s.va_numbers?.[0];
      if (s.permata_va_number) return { label: "Virtual account Permata", ref: `VA ${s.permata_va_number}` };
      return { label: `Virtual account ${BANK(va?.bank)}`, ref: va?.va_number ? `VA ${va.va_number}` : tid };
    }
    case "echannel": return { label: "Virtual account Mandiri", ref: s.bill_key ? `Biller ${s.biller_code}, kode ${s.bill_key}` : tid };
    case "qris": return { label: s.acquirer ? `QRIS (${s.acquirer === "gopay" ? "GoPay" : s.acquirer})` : "QRIS", ref: tid };
    case "gopay": return { label: "GoPay", ref: tid };
    case "shopeepay": return { label: "ShopeePay", ref: tid };
    case "credit_card": return { label: `Kartu ${s.card_type === "debit" ? "debit" : "kredit"}`, ref: s.masked_card ? `${s.masked_card}, ${tid}` : tid };
    case "cstore": return { label: s.store ? `Gerai ${s.store[0]!.toUpperCase()}${s.store.slice(1)}` : "Gerai", ref: tid };
    case "akulaku": case "kredivo": return { label: s.payment_type[0]!.toUpperCase() + s.payment_type.slice(1), ref: tid };
    default: return { label: "Midtrans", ref: tid };
  }
}
async function midtransStatus(orderId: string): Promise<MtStatus | null> {
  const r = await fetch(`${API_URL}/${encodeURIComponent(orderId)}/status`, { headers: { Authorization: basic(), Accept: "application/json" } });
  if (!r.ok) return null;
  return (await r.json()) as MtStatus;
}
const isPaid = (s: MtStatus) => s.transaction_status === "settlement" || (s.transaction_status === "capture" && (s.fraud_status ?? "accept") === "accept");

/** Periksa status di Midtrans untuk satu order_id, cocokkan jumlahnya dengan dokumen, lalu terapkan bila lunas. */
async function settle(token: string, orderId: string) {
  const ref = parseOrderId(orderId);
  if (!ref) return { result: "ignored" as const };
  const st = await midtransStatus(orderId);
  if (!st) return { result: "unknown" as const };
  if (!isPaid(st)) return { result: "pending" as const, status: st.transaction_status };
  const doc = await readDoc(token, ref.kind, ref.id);
  if (!doc) return { result: "missing" as const };
  if (Math.round(Number(st.gross_amount)) !== billOf(ref.kind, ref.id, doc.data).amount) return { result: "mismatch" as const };
  return { result: await applyPaid(token, ref.kind, ref.id, st) };
}

async function firebaseUid(req: Request) {
  const t = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, JWKS, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT });
    return String(payload.sub ?? "") || null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Metode tidak didukung." }, 405);
  if (!SERVER_KEY) return json({ error: "Pembayaran belum diatur di server." }, 503);

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "Permintaan tidak valid." }, 400);
  }

  try {
    /* 3. notifikasi dari Midtrans */
    if (typeof body.signature_key === "string") {
      const expect = await sha512(`${body.order_id}${body.status_code}${body.gross_amount}${SERVER_KEY}`);
      if (expect !== body.signature_key) return json({ error: "Tanda tangan tidak cocok." }, 403);
      const r = await settle(await googleAccessToken(), String(body.order_id));
      return json({ ok: true, ...r });
    }

    const uid = await firebaseUid(req);
    if (!uid) return json({ error: "Sesi tidak valid. Masuk lagi lalu coba." }, 401);
    const kind = body.kind;
    const id = String(body.id ?? "");
    if (!isKind(kind) || !id) return json({ error: "Tagihan tidak dikenal." }, 400);
    const token = await googleAccessToken();
    const doc = await readDoc(token, kind, id);
    if (!doc) return json({ error: "Tagihan tidak ditemukan." }, 404);
    const d = doc.data;
    const bill = billOf(kind, id, d);
    if (bill.buyerId !== uid) return json({ error: "Tagihan ini bukan milikmu." }, 403);

    /* 2. sinkron status setelah Snap ditutup */
    if (body.action === "sync") {
      if (!d.mtOrderId) return json({ ok: true, result: "none" });
      return json({ ok: true, ...(await settle(token, String(d.mtOrderId))) });
    }

    /* 1. buat transaksi Snap */
    if (body.action === "create") {
      if (!bill.open) return json({ error: "Tagihan ini tidak menunggu pembayaran." }, 409);
      if (bill.amount < 1) return json({ error: "Tagihan Rp0 tidak perlu dibayar." }, 409);
      const left = bill.expiresMs ? bill.expiresMs - Date.now() : undefined;
      if (left !== undefined && left < 30_000) return json({ error: "Waktu pembayaran sudah habis. Buat pesanan baru." }, 409);
      // transaksi sebelumnya untuk tagihan ini: bila sudah dibayar, jangan buat lagi; bila jaringan ke Midtrans gagal, tahan agar tidak bikin transaksi ganda
      if (d.mtOrderId && d.snapToken) {
        const prev = await midtransStatus(String(d.mtOrderId));
        if (!prev) {
          return json({ error: "Status transaksi sebelumnya belum bisa diperiksa. Coba lagi sebentar." }, 502);
        }
        if (isPaid(prev)) {
          await settle(token, String(d.mtOrderId));
          return json({ error: "Tagihan ini sudah dibayar. Muat ulang halaman." }, 409);
        }
        if (prev.status_code === "404" || prev.transaction_status === "pending") {
          return json({ ok: true, token: String(d.snapToken), orderId: String(d.mtOrderId), reused: true });
        }
      }
      const orderId = orderIdOf(kind, id);
      const payload: Record<string, unknown> = {
        transaction_details: { order_id: orderId, gross_amount: bill.amount },
        item_details: [{ id: id.slice(0, 50), price: bill.amount, quantity: 1, name: bill.title.slice(0, 50) }],
        customer_details: { first_name: (bill.name || "Pembeli").slice(0, 50), ...(bill.email ? { email: bill.email } : {}) },
      };
      if (left !== undefined) payload.expiry = { unit: "minutes", duration: Math.max(1, Math.floor(left / 60_000)) };
      const r = await fetch(SNAP_URL, {
        method: "POST",
        headers: { Authorization: basic(), "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const j = (await r.json().catch(() => ({}))) as { token?: string; redirect_url?: string; error_messages?: string[] };
      if (!r.ok || !j.token) {
        console.error("snap gagal", r.status, JSON.stringify(j.error_messages ?? j));
        return json({ error: "Midtrans menolak transaksi. Coba lagi sebentar." }, 502);
      }
      await patchDoc(token, kind, id, { mtOrderId: { stringValue: orderId }, snapToken: { stringValue: j.token } });
      return json({ ok: true, token: j.token, redirectUrl: j.redirect_url, orderId });
    }

    return json({ error: "Aksi tidak dikenal." }, 400);
  } catch (e) {
    console.error(String(e));
    return json({ error: "Layanan pembayaran sedang bermasalah. Coba lagi sebentar." }, 500);
  }
});
