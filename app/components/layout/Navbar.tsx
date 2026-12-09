"use client";

import { AnimatePresence, m as motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { HOME_OF, logout, ROLE_LABEL, useAccount, useRole } from "../../features/auth/session";
import { linksFor } from "./nav-links";
import { KainaraWordmark } from "../brand/KainaraLogo";

const AutoExpire = dynamic(() => import("../../features/bayar/PayCountdown").then((m) => m.AutoExpire), { ssr: false });
const NotifMenu = dynamic(() => import("./NotifMenu"), { ssr: false });
const AccountMenu = dynamic(() => import("./NavbarAccountControls").then((m) => m.AccountMenu), { ssr: false });
const MobileAccountActions = dynamic(() => import("./NavbarAccountControls").then((m) => m.MobileAccountActions), { ssr: false });

const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
const EASE = [0.16, 1, 0.3, 1] as const;

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const role = useRole();
  const links = linksFor(role);
  const account = useAccount();
  const router = useRouter();
  const signOut = () => {
    logout();
    router.push("/");
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-surface print:hidden">
      {(role === "pengguna" || role === "umkm") && <AutoExpire />}
      <nav
        aria-label="Navigasi utama"
        className="mx-auto grid h-[72px] max-w-[1440px] grid-cols-[1fr_auto] items-center px-4 md:px-10 lg:grid-cols-[1fr_auto_1fr]"
      >
        <Link href={role ? HOME_OF[role] : "/"} className="flex w-fit items-center py-1" aria-label={role ? `Kainara, ke halaman utama ${ROLE_LABEL[role]}` : "Kainara, ke beranda"}>
          <KainaraWordmark className="h-[26px] w-auto" />
        </Link>

        <ul className="hidden gap-6 text-[14px] font-medium lg:flex xl:gap-8">
          {links.map((l) => {
            // Halaman turunan (/katalog/xxx, /workshop/detail) tetap menandai menunya; /workshop-saya bukan /workshop
            const current = l.href === "/" ? pathname === "/" : under(pathname, l.href) || !!l.also?.some((a) => under(pathname, a));
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={current ? "page" : undefined}
                  className={`relative block pb-1 transition-opacity hover:opacity-60 ${current ? "font-semibold" : ""}`}
                >
                  {l.label}
                  {current && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-brand"
                      transition={{ type: "spring", stiffness: 380, damping: 34 }}
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center justify-end gap-2">
          {account && <NotifMenu />}
          {account && role ? (
            <AccountMenu role={role} onSignOut={signOut} />
          ) : (
            <motion.div whileTap={{ scale: 0.96 }}>
              <Link
                href="/masuk"
                className="block rounded-[2px] bg-brand px-5 py-3 text-[14px] font-medium text-on-dark transition-colors hover:bg-brand-hover"
              >
                Masuk
              </Link>
            </motion.div>
          )}
          <button
            type="button"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            aria-controls="menu-mobile"
            onClick={() => setOpen((v) => !v)}
            className="relative size-11 rounded-[2px] bg-brand lg:hidden"
          >
            <motion.span
              className="absolute left-[13px] top-[21px] h-[2px] w-[18px] bg-card"
              initial={false}
              animate={{ y: open ? 0 : -5, rotate: open ? 45 : 0 }}
              transition={{ duration: 0.25, ease: EASE }}
            />
            <motion.span
              className="absolute left-[13px] top-[21px] h-[2px] w-[18px] bg-card"
              initial={false}
              animate={{ y: open ? 0 : 5, rotate: open ? -45 : 0 }}
              transition={{ duration: 0.25, ease: EASE }}
            />
          </button>
        </div>
      </nav>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="menu-mobile"
            key="menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0, transition: { duration: 0.18 } }}
            transition={{ duration: 0.26, ease: EASE }}
            className="overflow-hidden border-t border-border bg-surface lg:hidden"
          >
            <div className="px-4 pb-5 pt-3">
              <ul className="flex flex-col text-[18px]">
                {links.map((l, i) => (
                  <motion.li
                    key={l.href}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, ease: EASE, delay: 0.04 + i * 0.04 }}
                  >
                    <Link
                      href={l.href}
                      onClick={() => setOpen(false)}
                      className="font-display block border-b border-border py-3"
                    >
                      {l.label}
                    </Link>
                  </motion.li>
                ))}
              </ul>
              {account && role && (
                <MobileAccountActions role={role} onNavigate={() => setOpen(false)} onSignOut={signOut} />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
