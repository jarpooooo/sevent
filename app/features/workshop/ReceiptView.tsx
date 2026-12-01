"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { PageSkeleton } from "../../components/ui/Skeleton";
import { dokUrl } from "../dokumen/links";

/**
 * Alamat lama /workshop-saya/receipt?kode=... Tiket kini dibuat dari template dokumen (DOCX dan PDF), jadi alamat ini
 * hanya mengalihkan ke tinjauan tiket yang sama dengan tombol Tiket di Pembelian saya.
 */
export default function ReceiptView() {
  const kode = useSearchParams().get("kode");
  const router = useRouter();
  useEffect(() => {
    router.replace(kode ? dokUrl("tiket-workshop", kode) : "/pembelian");
  }, [kode, router]);
  return <PageSkeleton />;
}
