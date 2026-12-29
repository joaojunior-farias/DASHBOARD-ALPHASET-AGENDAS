import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requestSite } from "@/server/config";
import { dashboardSession } from "@/server/dashboard-session";
import { CompanyPage } from "@/features/public-site/shared/company-page";
import { Agenda } from "@/features/agenda/agenda";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    evento?: string | string[];
    novo?: string;
    link?: string;
    encerrados?: string;
    antigos?: string;
    concluidos?: string;
  }>;
}) {
  const incoming = await headers();
  const site = requestSite(incoming);
  if (!site) notFound();
  if (site.kind === "site") return <CompanyPage />;
  if (site.kind === "agenda") return <Agenda mode="photographer" />;

  const session = await dashboardSession(incoming);
  if (!session) redirect("/entrar");
  if (!session.permissions.includes("agenda"))
    redirect(session.permissions.includes("site") ? "/site" : "/clientes");
  const { evento, novo, link, encerrados, antigos, concluidos } = await searchParams;
  const initialEventId = typeof evento === "string" ? evento : undefined;
  const initialPanel = novo === "1" ? "event" : link === "1" ? "invite" : undefined;
  const closedOnly = encerrados === "1";
  const completedOnly = !closedOnly && (concluidos === "1" || antigos === "1");
  return (
    <Agenda
      key={JSON.stringify([initialEventId, initialPanel, closedOnly, completedOnly])}
      mode="admin"
      initialEventId={initialEventId}
      initialPanel={initialPanel}
      closedOnly={closedOnly}
      completedOnly={completedOnly}
    />
  );
}
