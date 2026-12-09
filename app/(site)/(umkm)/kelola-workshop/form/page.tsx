import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../../../components/ui/Skeleton";
import WorkshopFormView from "../../../../features/workshop/WorkshopFormView";

export const metadata: Metadata = {
  title: "Buat workshop | Kainara",
  description: "Buat atau ubah workshop offline.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={<PageSkeleton />}>
        <WorkshopFormView />
      </Suspense>
    </main>
  );
}
