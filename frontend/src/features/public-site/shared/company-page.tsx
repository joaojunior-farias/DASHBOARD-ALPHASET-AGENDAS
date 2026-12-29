import { isTestPreview } from "@/config/application";
import { SportsSite } from "@/features/public-site/sports/sports-site";
import { CompanySite } from "@/features/public-site/studio/company-site";
import { sportsToday } from "@/features/public-site/sports/sports-calendar-model";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requestSite } from "@/server/config";
import { callBackend } from "@/server/backend";
import { CompanyConstruction } from "@/features/public-site/studio/company-construction";
import { CompanyHome } from "@/features/public-site/studio/company-home";
import type { SiteData } from "@/features/public-site/shared/company-model";
export async function CompanyPage({
  section = "home",
}: {
  section?: "home" | "sports" | "studio";
}) {
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "site") notFound();
  const response = await callBackend(incoming, "/api/site");
  if (!response.ok)
    return (
      <main className="company-unavailable">
        <img src="/alpha-set.png" alt="Alpha Set" width="240" height="96" />
        <h1>Estamos preparando nossos próximos registros.</h1>
        <p>Tente novamente em instantes.</p>
      </main>
    );
  const data = (await response.json()) as SiteData;
  if (section === "sports" && (isTestPreview() || data.settings.sportsPublished === "true"))
    return <SportsSite data={data} today={sportsToday()} preview={false} />;
  if (isTestPreview() && section === "studio") return <CompanySite section="studio" data={data} />;
  return section === "home" ? (
    <CompanyHome settings={data.settings} />
  ) : (
    <CompanyConstruction section={section} settings={data.settings} />
  );
}
