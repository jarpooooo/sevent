import type { Metadata, Viewport } from "next";
import { Archivo, Inter } from "next/font/google";
import MotionProvider from "./components/motion/MotionProvider";
import AuthSync from "./features/auth/AuthSync";
import EmailGate from "./features/auth/EmailGate";
import QuotaNotice from "./components/layout/QuotaNotice";
import "./globals.css";
import { OG_IMAGE, SITE } from "./lib/seo";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const DESC = "Marketplace B2B sisa tekstil yang menghubungkan pabrik dengan UMKM penjahit terverifikasi.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Kainara | Sisa kain pabrik untuk UMKM penjahit", template: "%s" },
  description: DESC,
  applicationName: "Kainara",
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Kainara",
    title: "Kainara | Sisa kain pabrik untuk UMKM penjahit",
    description: DESC,
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: "Kainara", description: DESC, images: ["/images/og.jpg"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", name: "Kainara", url: SITE, logo: `${SITE}/icon.svg`, description: DESC },
    { "@type": "WebSite", name: "Kainara", url: SITE, inLanguage: "id" },
  ],
});

export const viewport: Viewport = {
  themeColor: "#EEF1EA",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${archivo.variable} ${inter.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
        <MotionProvider>
          <AuthSync />
          <EmailGate />
          <QuotaNotice />
          {children}
        </MotionProvider>
      </body>
    </html>
  );
}
