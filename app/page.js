import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import PusatArsipDashboard from "@/components/PusatArsipDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/login");
  }

  return <PusatArsipDashboard admin={admin} />;
}
