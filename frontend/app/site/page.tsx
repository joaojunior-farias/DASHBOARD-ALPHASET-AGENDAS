import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requestSite } from "@/server/config";
import { dashboardSession } from "@/server/dashboard-session";
import { SiteOverview } from "@/features/site-management/site-overview";
import { callBackend } from "@/server/backend";
export default async function Page() {
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "dashboard") notFound();
  const session = await dashboardSession(incoming);
  if (!session) redirect("/entrar");
  if (!session.permissions.includes("site")) notFound();
  const response = await callBackend(incoming, "/api/site");
  const data = response.ok ? await response.json() : null;
  return <SiteOverview siteUrl={data?.siteUrl || "https://alphasetstudio.com.br"} />;
}
