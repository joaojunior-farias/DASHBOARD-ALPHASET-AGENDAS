import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requestSite } from "@/server/config";
import { dashboardSession } from "@/server/dashboard-session";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ServerMonitoring } from "@/features/monitoring/server-monitoring";
export const metadata = { title: "Monitoramento do servidor | Alpha Set" };
export default async function Page() {
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "dashboard") notFound();
  const session = await dashboardSession(incoming);
  if (!session) redirect("/entrar");
  if (!session.permissions.includes("admin")) notFound();
  return (
    <DashboardShell area="monitoring">
      <ServerMonitoring />
    </DashboardShell>
  );
}
