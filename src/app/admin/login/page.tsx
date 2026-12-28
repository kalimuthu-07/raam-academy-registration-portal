import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminLoginForm } from "@/components/AdminLoginForm";

export const metadata: Metadata = {
  title: "Administrator Login | RAAM Academy",
  description: "Secure administrator login for the RAAM Academy Final Project Registration Portal.",
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) {
    redirect("/admin/final-projects");
  }

  return <AdminLoginForm />;
}
