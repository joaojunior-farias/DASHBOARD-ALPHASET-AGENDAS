import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requestSite } from "@/server/config";
import { callBackend } from "@/server/backend";
import { CompanySite } from "./company-site";
import type { SiteData } from "./company-model";
export async function CompanyPage({ section = "home" }: { section?: "home" | "sports" | "studio" }) {
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "site") notFound();
  const response = await callBackend(incoming, "/api/site");
  if (!response.ok) return <main className="company-unavailable"><img src="/alpha-set.png" alt="Alpha Set" width="240" height="96" /><h1>Estamos preparando nossos próximos registros.</h1><p>Tente novamente em instantes.</p></main>;
  return <CompanySite section={section} data={await response.json() as SiteData} />;
}
