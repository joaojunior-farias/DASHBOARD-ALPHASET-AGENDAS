import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requestSite } from "@/server/config";
import { dashboardSession } from "@/server/dashboard-session";
import { UsersManager } from "@/features/users/users-manager";

export default async function UsersPage() {
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "dashboard") notFound();
  const session = await dashboardSession(incoming);
  if (!session) redirect("/entrar");
  if (!session.permissions.includes("admin")) redirect("/");
  return <UsersManager />;
}
