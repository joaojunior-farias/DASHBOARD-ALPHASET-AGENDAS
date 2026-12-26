import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requestSite } from "@/server/config";
import { callBackend } from "@/server/backend";
import { CompanyConstruction } from "./company-construction";
import { CompanyHome } from "./company-home";
import type { SiteData } from "./company-model";
export async function CompanyPage({ section = "home" }: { section?: "home" | "sports" | "studio" }) {
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "site") notFound();
  const response = await callBackend(incoming, "/api/site");
  if (!response.ok) return <main className="company-unavailable"><img src="/alpha-set.png" alt="Alpha Set" width="240" height="96" /><h1>Estamos preparando nossos próximos registros.</h1><p>Tente novamente em instantes.</p></main>;
  const data = await response.json() as SiteData;
  return section === "home" ? <CompanyHome settings={data.settings} /> : <CompanyConstruction section={section} settings={data.settings} />;
}
