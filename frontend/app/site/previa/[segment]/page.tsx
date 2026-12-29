import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requestSite } from "@/server/config";
import { dashboardSession } from "@/server/dashboard-session";
import { callBackend } from "@/server/backend";
import { CompanySite } from "@/features/public-site/studio/company-site";
import { sportsToday } from "@/features/public-site/sports/sports-calendar-model";
import { SportsSite } from "@/features/public-site/sports/sports-site";
import type { SiteData } from "@/features/public-site/shared/company-model";
import "@/features/public-site/studio/styles/company.css";

export const metadata = {
  title: "Prévia interna | Alpha Set",
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ segment: string }> }) {
  const { segment } = await params;
  if (segment !== "esporte" && segment !== "studio") notFound();
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "dashboard") notFound();
  const session = await dashboardSession(incoming);
  if (!session) redirect("/entrar");
  if (!session.permissions.includes("site")) notFound();
  const response = await callBackend(incoming, "/api/site");
  if (!response.ok)
    return (
      <main className="company-unavailable">
        <h1>Não foi possível carregar a prévia.</h1>
        <p>Tente novamente em instantes.</p>
        <Link href="/site">Voltar ao painel</Link>
      </main>
    );
  const data = (await response.json()) as SiteData;
  const preview = { ...data, entries: data.entries.filter((entry) => entry.published) };
  return (
    <>
      <aside className="company-preview-notice" aria-label="Prévia interna">
        <div>
          <strong>Prévia de {segment === "esporte" ? "Esporte" : "Studio"}</strong>
          <p>
            Esta é a página em desenvolvimento. Os visitantes veem a tela de site em construção.
          </p>
        </div>
        <Link href="/site">Voltar ao painel</Link>
      </aside>
      {segment === "esporte" ? (
        <SportsSite data={preview} today={sportsToday()} />
      ) : (
        <CompanySite section="studio" data={preview} preview />
      )}
    </>
  );
}
