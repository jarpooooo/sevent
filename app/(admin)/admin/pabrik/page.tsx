import type { Metadata } from "next";
import { ListAkun } from "../../../features/admin/ListViews";

export const metadata: Metadata = { title: "Pabrik | Admin Kainara", description: "Dashboard admin Kainara." };

export default function Page() {
  return <ListAkun kind="pabrik" />;
}
