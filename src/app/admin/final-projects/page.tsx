import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminDashboard } from "@/components/AdminDashboard";

export const metadata: Metadata = {
  title: "Admin Dashboard – Final Projects | RAAM Academy",
  description:
    "Manage team registrations, lateral-entry verification, project locking, audit logs, and Excel exports.",
};

export const dynamic = "force-dynamic";

export default async function AdminFinalProjectsPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  return <AdminDashboard />;
}
