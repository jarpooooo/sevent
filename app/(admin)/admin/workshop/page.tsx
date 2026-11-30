import type { Metadata } from "next";
import { Suspense } from "react";
import { ListWorkshop } from "../../../features/admin/ListViews";

export const metadata: Metadata = { title: "Workshop | Admin Kainara", description: "Dashboard admin Kainara. Demo, data contoh." };

export default function Page() {
  return (
    <Suspense>
      <ListWorkshop />
    </Suspense>
  );
}
