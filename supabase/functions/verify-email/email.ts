// Isi email kode verifikasi. Semua gaya inline dan tata letak memakai tabel supaya tampil sama di Gmail, Outlook, dan aplikasi ponsel.
// Palet dan bentuk mengikuti situs Kainara: teal, ochre, hijau pucat, sudut 2px, tanpa gradasi.
const SITE = "https://kainara-id.web.app";

const FONT = "'Archivo','Helvetica Neue',Helvetica,Arial,sans-serif";

/** Deretan kotak kecil bernada teal, pucat, dan ochre: gema dari mosaik di situs. */
function mosaicStrip() {
  const tones = ["#16746a", "#dfefed", "#16746a", "#e8a33d", "#dfefed", "#16746a", "#dfefed", "#16746a", "#e8a33d", "#dfefed", "#16746a", "#dfefed"];
  return `<tr>${tones.map((c) => `<td width="8.33%" height="10" style="background:${c};font-size:0;line-height:0;">&nbsp;</td>`).join("")}</tr>`;
}

export function verifyEmailHtml(code: string): string {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>Kode verifikasi Kainara</title>
</head>
<body style="margin:0;padding:0;background:#eef1ea;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#eef1ea;font-size:1px;line-height:1px;">Kodemu ${code}. Berlaku 10 menit. Jangan bagikan ke siapa pun.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef1ea;">
<tr><td align="center" style="padding:32px 16px;">

<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;">
<tr><td style="padding:0 4px 18px 4px;font-family:${FONT};font-size:22px;font-weight:700;letter-spacing:-0.5px;color:#0b0f0c;">Kainara</td></tr>
</table>

<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background:#ffffff;border:1px solid #c9d0ca;border-radius:2px;">
  <tr><td style="padding:0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${mosaicStrip()}</table>
  </td></tr>
  <tr><td style="padding:36px 36px 8px 36px;font-family:${FONT};">
    <h1 style="margin:0;font-size:28px;line-height:1.15;font-weight:700;letter-spacing:-0.8px;color:#0b0f0c;">Kode verifikasi akunmu</h1>
    <p style="margin:14px 0 0 0;font-size:16px;line-height:1.6;color:#4a544d;">Masukkan kode ini di halaman verifikasi Kainara untuk mengaktifkan akunmu.</p>
  </td></tr>
  <tr><td style="padding:22px 36px 6px 36px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr><td align="center" style="background:#dfefed;border-left:4px solid #e8a33d;border-radius:2px;padding:22px 0 22px 12px;font-family:'Courier New',Courier,monospace;font-size:38px;line-height:1;font-weight:700;letter-spacing:12px;color:#0b0f0c;">${code}</td></tr>
    </table>
    <p style="margin:12px 0 0 0;font-family:${FONT};font-size:14px;line-height:1.5;color:#5b655e;">Berlaku 10 menit sejak email ini dikirim.</p>
  </td></tr>
  <tr><td style="padding:22px 36px 8px 36px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr><td style="background:#16746a;border-radius:2px;"><a href="${SITE}/verifikasi" target="_blank" style="display:inline-block;padding:14px 26px;font-family:${FONT};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">Buka halaman verifikasi</a></td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:26px 36px 34px 36px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #c9d0ca;">
      <tr><td style="padding-top:18px;font-family:${FONT};font-size:14px;line-height:1.6;color:#5b655e;">
        Jangan bagikan kode ini ke siapa pun, termasuk yang mengaku dari Kainara. Kami tidak pernah memintanya.<br>
        Tidak merasa mendaftar? Abaikan email ini, akunmu tidak akan aktif tanpa kode tersebut.
      </td></tr>
    </table>
  </td></tr>
</table>

<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;">
<tr><td style="padding:18px 4px 0 4px;font-family:${FONT};font-size:13px;line-height:1.6;color:#5b655e;">
  Kainara menghubungkan sisa kain pabrik dengan UMKM penjahit dan pembeli di Indonesia.<br>
  <a href="${SITE}" target="_blank" style="color:#16746a;text-decoration:underline;">kainara-id.web.app</a>
</td></tr>
</table>

</td></tr>
</table>
</body>
</html>`;
}

export function verifyEmailText(code: string): string {
  return `Kode verifikasi Kainara kamu: ${code}\n\nBerlaku 10 menit. Masukkan kode ini di ${SITE}/verifikasi.\n\nJangan bagikan kode ini ke siapa pun. Abaikan email ini bila kamu tidak mendaftar di Kainara.`;
}
