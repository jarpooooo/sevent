import Navbar from "../components/layout/Navbar";
import CtaFooter from "../features/publik/home/CtaFooter";

// Navbar tinggal di layout supaya tetap ada saat pindah halaman,
// dan garis bawah menu aktif bisa bergeser mulus antar halaman. Footer beranda dipakai di semua halaman situs.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      {children}
      <CtaFooter />
    </>
  );
}
