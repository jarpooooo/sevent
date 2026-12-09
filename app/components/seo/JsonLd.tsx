/** Data terstruktur schema.org untuk satu halaman. Tanda `<` di-escape supaya isi teks tidak bisa menutup tag script. */
export default function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\u003c") }} />;
}
