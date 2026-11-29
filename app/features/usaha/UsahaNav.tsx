"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/pendapatan", label: "Pendapatan" },
  { href: "/kelola-workshop", label: "Workshop" },
  { href: "/produk-saya", label: "Produk" },
];

/** Sub-menu "Usaha saya" untuk UMKM penjual: pendapatan, workshop, dan produk dalam satu tempat. */
export default function UsahaNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Usaha saya" className="mb-7 flex w-fit gap-1 rounded-full bg-brand-soft p-1">
      {ITEMS.map((i) => {
        const on = pathname === i.href || pathname.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-[13px] font-medium transition-colors sm:px-5 ${on ? "bg-brand text-on-dark" : "text-text hover:bg-card/60"}`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
