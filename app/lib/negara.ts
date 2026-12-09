/**
 * Daftar negara dalam bahasa Indonesia untuk isian "Negara asal": anggota PBB, ditambah Palestina, Vatikan, Taiwan,
 * Kosovo, Hong Kong, dan Makau. Diurutkan sesuai abjad Indonesia.
 */
const DAFTAR = [
  "Afganistan", "Afrika Selatan", "Albania", "Aljazair", "Amerika Serikat", "Andorra", "Angola", "Antigua dan Barbuda",
  "Arab Saudi", "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan", "Bahama", "Bahrain", "Bangladesh", "Barbados",
  "Belanda", "Belarus", "Belgia", "Belize", "Benin", "Bhutan", "Bolivia", "Bosnia dan Herzegovina", "Botswana", "Brasil",
  "Britania Raya (Inggris)", "Brunei Darussalam", "Bulgaria", "Burkina Faso", "Burundi", "Ceko", "Chad", "Chili", "Denmark",
  "Djibouti", "Dominika", "Ekuador", "El Salvador", "Eritrea", "Estonia", "Eswatini", "Ethiopia", "Fiji", "Filipina",
  "Finlandia", "Gabon", "Gambia", "Georgia", "Ghana", "Grenada", "Guatemala", "Guinea", "Guinea Khatulistiwa", "Guinea-Bissau",
  "Guyana", "Haiti", "Honduras", "Hong Kong", "Hongaria", "India", "Indonesia", "Irak", "Iran", "Irlandia", "Islandia",
  "Israel", "Italia", "Jamaika", "Jepang", "Jerman", "Kamboja", "Kamerun", "Kanada", "Kazakhstan", "Kenya",
  "Kepulauan Marshall", "Kepulauan Solomon", "Kirgizstan", "Kiribati", "Kolombia", "Komoro", "Kongo",
  "Korea Selatan", "Korea Utara", "Kosovo", "Kosta Rika", "Kroasia", "Kuba", "Kuwait", "Laos", "Latvia", "Lebanon", "Lesotho",
  "Liberia", "Libya", "Liechtenstein", "Lituania", "Luksemburg", "Madagaskar", "Makau", "Makedonia Utara", "Maladewa",
  "Malawi", "Malaysia", "Mali", "Malta", "Maroko", "Mauritania", "Mauritius", "Meksiko", "Mesir", "Mikronesia", "Moldova",
  "Monako", "Mongolia", "Montenegro", "Mozambik", "Myanmar", "Namibia", "Nauru", "Nepal", "Niger", "Nigeria", "Nikaragua",
  "Norwegia", "Oman", "Pakistan", "Palau", "Palestina", "Panama", "Pantai Gading", "Papua Nugini", "Paraguay", "Peru",
  "Polandia", "Portugal", "Prancis", "Qatar", "Republik Afrika Tengah", "Republik Demokratik Kongo", "Republik Dominika",
  "Rumania", "Rusia", "Rwanda", "Saint Kitts dan Nevis", "Saint Lucia", "Saint Vincent dan Grenadine", "Samoa", "San Marino",
  "Sao Tome dan Principe", "Selandia Baru", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapura", "Siprus",
  "Slovakia", "Slovenia", "Somalia", "Spanyol", "Sri Lanka", "Sudan", "Sudan Selatan", "Suriah", "Suriname", "Swedia", "Swiss",
  "Taiwan", "Tajikistan", "Tanjung Verde", "Tanzania", "Thailand", "Timor Leste", "Tiongkok", "Togo", "Tonga",
  "Trinidad dan Tobago", "Tunisia", "Turki", "Turkmenistan", "Tuvalu", "Uganda", "Ukraina", "Uni Emirat Arab", "Uruguay",
  "Uzbekistan", "Vanuatu", "Vatikan", "Venezuela", "Vietnam", "Yaman", "Yordania", "Yunani", "Zambia", "Zimbabwe",
] as const;

export const NEGARA: readonly string[] = [...DAFTAR].sort((a, b) => a.localeCompare(b, "id"));

/** Huruf kecil tanpa tanda baca, supaya pencarian "cina", "Tiongkok", atau "tiongkok " sama-sama cocok. */
export const normNegara = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Kata lain yang dipakai orang untuk beberapa negara, supaya pencarian tetap ketemu. */
const ALIAS: Record<string, string> = {
  cina: "Tiongkok", china: "Tiongkok", inggris: "Britania Raya (Inggris)", uk: "Britania Raya (Inggris)", usa: "Amerika Serikat",
  amerika: "Amerika Serikat", us: "Amerika Serikat", uae: "Uni Emirat Arab", emirat: "Uni Emirat Arab", korea: "Korea Selatan",
  holland: "Belanda", germany: "Jerman", japan: "Jepang", turkey: "Turki", turkiye: "Turki", switzerland: "Swiss",
  brunei: "Brunei Darussalam", timor: "Timor Leste", "ivory coast": "Pantai Gading", burma: "Myanmar", czechia: "Ceko",
};

/** Nama resmi di daftar bila `s` cocok (tanpa membedakan huruf besar kecil, termasuk kata lain seperti "China"), selain itu `undefined`. */
export const cocokNegara = (s: string): string | undefined =>
  NEGARA.find((n) => normNegara(n) === normNegara(s)) ?? ALIAS[normNegara(s)];

/** Daftar yang cocok dengan ketikan: nama yang mengandung teks (yang diawali teks lebih dulu), ditambah padanan alias. */
export function cariNegara(q: string): readonly string[] {
  const k = normNegara(q);
  if (!k) return NEGARA;
  const awal: string[] = [];
  const isi: string[] = [];
  for (const n of NEGARA) {
    const x = normNegara(n);
    if (x.startsWith(k)) awal.push(n);
    else if (x.includes(k)) isi.push(n);
  }
  const alias = Object.entries(ALIAS)
    .filter(([a, n]) => a.startsWith(k) && !awal.includes(n) && !isi.includes(n))
    .map(([, n]) => n);
  return [...awal, ...isi, ...alias];
}
