import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailWorkshop } from "../../../../features/admin/Details";

export const metadata: Metadata = { title: "Detail workshop | Admin Kainara", description: "Detail workshop dan peserta di dashboard admin Kainara. Demo, data contoh." };

export default function Page() {
  return (
    <Suspense>
      <DetailWorkshop />
    </Suspense>
  );
}
