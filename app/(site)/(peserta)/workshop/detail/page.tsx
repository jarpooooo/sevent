import type { Metadata } from "next";
import { Suspense } from "react";
import WorkshopDetailView from "../../../../features/workshop/WorkshopDetailView";

export const metadata: Metadata = {
  title: "Detail workshop | Kainara",
  description: "Jadwal, lokasi, dan tiket workshop offline.",
};

export default function Page() {
  return (
    <main>
      <Suspense fallback={null}>
        <WorkshopDetailView />
      </Suspense>
    </main>
  );
}
