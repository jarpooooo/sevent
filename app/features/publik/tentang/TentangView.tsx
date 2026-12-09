"use client";

import Image from "next/image";
import { isUnoptimizedImg, media } from "../../../lib/media";
import Link from "next/link";
import MosaicCover from "../../../components/mosaic/MosaicCover";

const PERAN = [
  {
    nama: "Pabrik",
    tugas:
      "Mencatat sisa produksi menurut kategori dan grade, menjual Grade A dan B dengan harga terjangkau, menyalurkan Grade C, D, dan E lewat jalur perca gratis (Rp0) dan diantar pabrik, serta melengkapi dokumen keluar gudang (NIB wajib; izin KB wajib bagi Kawasan Berikat, opsional bagi non-KB).",
  },
  {
    nama: "UMKM",
    tugas:
      "Memilih bahan sesuai kebutuhan, menjadwalkan kelas workshop mengolah limbah bersama warga, menjual produk jadi, serta memantau omzet dan laporan penghasilan (komisi platform 5%).",
  },
  {
    nama: "Pengguna (Masyarakat Umum)",
    tugas:
      "Mendaftar kelas workshop offline dengan tiket otomatis dan membeli produk hasil olahan kain sisa langsung dari UMKM.",
  },
  {
    nama: "Admin",
    tugas:
      "Memverifikasi akun pabrik dan UMKM, meninjau kelengkapan usaha, serta memantau pesanan dan workshop.",
  },
];

export default function TentangView() {
  return (
    <article className="bg-surface pt-[72px]">
      <div className="mx-auto max-w-[1440px] px-5 pb-20 pt-10 sm:px-10 md:pb-28 md:pt-14 lg:px-16">
        {/* Pembuka editorial asimetris: judul lugas + foto wawancara penuh */}
        <header className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-12">
          <div className="lg:col-span-5">
            <h1 className="font-display text-[clamp(38px,5vw,64px)] leading-[1.03] tracking-[-0.035em]">
              Dari ruang kerja Tukik di Yogyakarta.
            </h1>
            <p className="mt-6 max-w-[520px] text-[17px] leading-[1.6] text-text-muted">
              Kainara berawal dari kunjungan lapangan kami ke Rumah Tukik milik Ibu Yenny Christin di Yogyakarta pada
              November 2026. Dari percakapan di ruang studionya, kami melihat langsung bagaimana sisa kain pabrik yang
              ditolak karena ruang simpan penuh bisa berakhir dibakar, sementara di tempat yang sama kelas menjahit
              perca justru diminati warga.
            </p>
          </div>

          <figure className="lg:col-span-7">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-inverse">
              <Image
                src={media("lapangan/wawancara-tukik.webp")}
                alt="Diskusi tim Kainara bersama Ibu Yenny Christin di ruang studio Rumah Tukik, Yogyakarta"
                fill
                preload
                sizes="(min-width: 1024px) 780px, 100vw"
                unoptimized={isUnoptimizedImg(media("lapangan/wawancara-tukik.webp"))}
                className="object-cover"
              />
              <MosaicCover cols={8} rows={6} hidden seed={31} trigger="mount" startDelay={0.2} origin={{ x: 0.3, y: 0.7 }} className="absolute inset-0" />
            </div>
            <figcaption className="mt-3 text-[13px] leading-5 text-text-muted">
              Percakapan bersama Ibu Yenny Christin (pendiri Rumah Tukik) di Yogyakarta, November 2026.
            </figcaption>
          </figure>
        </header>

        {/* Esai lapangan + foto validasi laptop */}
        <section
          aria-labelledby="temuan-judul"
          className="mt-20 grid gap-12 border-t border-border pt-14 lg:mt-24 lg:grid-cols-12 lg:gap-14 lg:pt-16"
        >
          <div className="flex flex-col gap-5 lg:col-span-7">
            <h2
              id="temuan-judul"
              className="font-display text-[clamp(28px,3.6vw,42px)] leading-[1.08] tracking-[-0.03em]"
            >
              Kenapa pabrik dan UMKM perlu tersambung
            </h2>
            <p className="max-w-[64ch] text-[16px] leading-[1.7] text-text-soft">
              Di lapangan, pabrik yang sudah mengenal satu pengrajin sering terus mengirimkan sisa kainnya dalam jumlah
              besar ke tempat yang sama. Masalah muncul ketika kapasitas pengrajin itu penuh dan terpaksa menolak:
              tanpa jejaring ke UMKM pengolah lain, sisa kain yang ditolak berisiko berakhir dibakar atau dibuang.
            </p>
            <p className="max-w-[64ch] text-[16px] leading-[1.7] text-text-soft">
              Ibu Yenny juga mengingatkan soal keadilan biaya. Limbah tekstil adalah tanggung jawab pabrik agar tidak
              mencemari lingkungan, sehingga tidak masuk akal membebani UMKM untuk membeli sampah. Sisa kain berkualitas
              bagus (Grade A dan B, minimal 95% dan 80% luas layak pakai) layak dijual murah oleh pabrik, sedangkan
              perca campuran hingga potongan mikro (Grade C, D, dan E) disalurkan lewat jalur perca gratis (Rp0)
              dan diantar pabrik ke pengrajin lain yang siap menampung.
            </p>
            <p className="max-w-[64ch] text-[16px] leading-[1.7] text-text-soft">
              Supaya bahan yang datang berkarung-karung benar-benar habis terolah, Rumah Tukik membuka kelas mengolah
              limbah kain. Kelas ini diminati warga, terutama ibu-ibu sekitar, dan menghasilkan tas, dekorasi rumah,
              serta kriya yang laku dijual. Dari pola ini kami membuat fitur Workshop dan etalase Produk di
              Kainara.
            </p>
          </div>

          <figure className="lg:col-span-5 lg:pt-2">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-inverse">
              <Image
                src={media("lapangan/validasi-aplikasi.webp")}
                alt="Ibu Yenny Christin meninjau langsung tampilan prototipe Kainara di laptop bersama tim"
                fill
                sizes="(min-width: 1024px) 540px, 100vw"
                unoptimized={isUnoptimizedImg(media("lapangan/validasi-aplikasi.webp"))}
                className="object-cover"
              />
              <MosaicCover cols={6} rows={5} hidden seed={33} trigger="inView" origin={{ x: 0.5, y: 0.5 }} className="absolute inset-0" />
            </div>
            <figcaption className="mt-3 text-[13px] leading-5 text-text-muted">
              Ibu Yenny meninjau langsung alur aplikasi Kainara di laptop untuk menyesuaikan kebutuhan UMKM.
            </figcaption>
          </figure>
        </section>

        {/* Galeri karya asimetris: 1 dominan kiri, 2 bertumpuk kanan */}
        <section aria-labelledby="karya-judul" className="mt-20 border-t border-border pt-14 lg:mt-24 lg:pt-16">
          <div className="max-w-[620px]">
            <h2
              id="karya-judul"
              className="font-display text-[clamp(28px,3.6vw,42px)] leading-[1.08] tracking-[-0.03em]"
            >
              Hasil olahan dari sisa kain
            </h2>
            <p className="mt-3 text-[16px] leading-[1.6] text-text-muted">
              Foto berikut adalah hasil olahan langsung di studio Tukik Eco Learning Space, Yogyakarta.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <figure className="lg:col-span-7">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-inverse lg:aspect-auto lg:h-[540px]">
                <Image
                  src={media("lapangan/karya-perca.webp")}
                  alt="Keset tenun, cermin bingkai perca, bantal, dan kap lampu buatan studio Tukik Yogyakarta"
                  fill
                  sizes="(min-width: 1024px) 780px, 100vw"
                  unoptimized={isUnoptimizedImg(media("lapangan/karya-perca.webp"))}
                  className="object-cover"
                />
                <MosaicCover cols={8} rows={6} hidden seed={35} trigger="inView" origin={{ x: 0.5, y: 0.5 }} className="absolute inset-0" />
              </div>
              <figcaption className="mt-3 text-[13px] leading-5 text-text-muted">
                Keset tenun, cermin bingkai bola perca, bantal, dan kap lampu dari sisa kain di studio Tukik.
              </figcaption>
            </figure>

            <div className="flex flex-col gap-6 lg:col-span-5">
              <figure>
                <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[2px] bg-inverse lg:aspect-auto lg:h-[252px]">
                  <Image
                    src={media("lapangan/tas-kriya.webp")}
                    alt="Tas anyam beraplikasi bunga satin perca, pouch batik, dan lukisan patchwork dari limbah tekstil"
                    fill
                    sizes="(min-width: 1024px) 540px, 100vw"
                    unoptimized={isUnoptimizedImg(media("lapangan/tas-kriya.webp"))}
                    className="object-cover"
                  />
                </div>
                <figcaption className="mt-2.5 text-[13px] leading-5 text-text-muted">
                  Clutch bunga satin perca, pouch batik, dan lukisan kain patchwork.
                </figcaption>
              </figure>

              <figure>
                <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[2px] bg-inverse lg:aspect-auto lg:h-[228px]">
                  <Image
                    src={media("lapangan/studio-tukik.webp")}
                    alt="Halaman Tukik Eco Learning Space Yogyakarta dengan deretan galon berisi tumpukan perca kain"
                    fill
                    sizes="(min-width: 1024px) 540px, 100vw"
                    unoptimized={isUnoptimizedImg(media("lapangan/studio-tukik.webp"))}
                    className="object-cover"
                  />
                </div>
                <figcaption className="mt-2.5 text-[13px] leading-5 text-text-muted">
                  Halaman Tukik Eco Learning Space dengan barisan galon berisi sisa potongan kain.
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Empat peran + foto tim bersama Ibu Yenny */}
        <section
          aria-labelledby="peran-judul"
          className="mt-20 grid gap-10 rounded-[2px] bg-brand-soft p-6 sm:p-10 lg:mt-24 lg:grid-cols-12 lg:items-start lg:gap-12 lg:p-12"
        >
          <div className="lg:col-span-7">
            <h2
              id="peran-judul"
              className="font-display text-[clamp(28px,3.2vw,38px)] leading-[1.1] tracking-[-0.03em]"
            >
              Empat peran di dalam Kainara
            </h2>
            <dl className="mt-6 divide-y divide-border-strong/50 border-y border-border-strong/50">
              {PERAN.map((p) => (
                <div key={p.nama} className="grid gap-1.5 py-4 sm:grid-cols-[180px_1fr] sm:gap-6">
                  <dt className="text-[15px] font-semibold text-text">{p.nama}</dt>
                  <dd className="text-[14px] leading-[1.6] text-text-soft">{p.tugas}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/masuk"
                className="rounded-[2px] bg-brand px-6 py-3.5 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
              >
                Masuk atau daftar
              </Link>
              <Link
                href="/alur-kerja"
                className="rounded-[2px] border border-brand px-6 py-3.5 text-[14px] font-medium text-brand transition-colors hover:bg-card/70"
              >
                Lihat alur kerja
              </Link>
            </div>
          </div>

          <figure className="lg:col-span-5">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-inverse">
              <Image
                src={media("lapangan/tim-tukik.webp")}
                alt="Tim Kainara berfoto bersama Ibu Yenny Christin di depan papan nama Tukik Yogyakarta"
                fill
                sizes="(min-width: 1024px) 520px, 100vw"
                unoptimized={isUnoptimizedImg(media("lapangan/tim-tukik.webp"))}
                className="object-cover"
              />
              <MosaicCover cols={6} rows={5} hidden seed={37} trigger="inView" origin={{ x: 0.5, y: 0.5 }} className="absolute inset-0" />
            </div>
            <figcaption className="mt-3 text-[12px] leading-5 text-text-muted">
              Tim Kainara bersama Ibu Yenny Christin di depan Rumah Tukik, Yogyakarta. Seluruh foto ditampilkan atas
              izin narasumber sebagai dokumentasi kunjungan lapangan.
            </figcaption>
          </figure>
        </section>
      </div>
    </article>
  );
}
