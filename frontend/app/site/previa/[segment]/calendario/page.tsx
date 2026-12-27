import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requestSite } from "@/server/config";
import { dashboardSession } from "@/server/dashboard-session";
import { callBackend } from "@/server/backend";
import { SportsSite } from "@/app/sports-site";
import { sportsToday } from "@/app/sports-calendar-model";
import type { SiteData } from "@/app/company-model";
import "@/app/company.css";

export const metadata = { title: "Calendário de eventos | Prévia Alpha Set", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ segment: string }> }) {
  if ((await params).segment !== "esporte") notFound();
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "dashboard") notFound();
  const session = await dashboardSession(incoming);
  if (!session) redirect("/entrar");
  if (!session.permissions.includes("site")) notFound();
  const response = await callBackend(incoming,"/api/site");
  if (!response.ok) return <main className="company-unavailable"><h1>Não foi possível carregar o calendário.</h1><Link href="/site">Voltar ao painel</Link></main>;
  const data = await response.json() as SiteData;
  return <><aside className="company-preview-notice" aria-label="Prévia interna"><div><strong>Prévia do calendário esportivo</strong><p>Eventos ilustrativos para revisar o visual e a navegação. O cadastro será ajustado na próxima etapa.</p></div><Link href="/site">Voltar ao painel</Link></aside><SportsSite data={data} today={sportsToday()} page="calendar"/></>;
}
