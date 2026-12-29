import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isTestPreview } from "@/config/application";
import { requestSite } from "@/server/config";
import { callBackend } from "@/server/backend";
import { SportsSite } from "@/features/public-site/sports/sports-site";
import { sportsToday } from "@/features/public-site/sports/sports-calendar-model";
import type { SiteData } from "./company-model";

export async function TestSportsPage({ page }: { page: "calendar" | "artwork" }) {
  const incoming = await headers();
  if (!isTestPreview() || requestSite(incoming)?.kind !== "site") notFound();
  const response = await callBackend(incoming, "/api/site");
  if (!response.ok)
    return (
      <main>
        <h1>Não foi possível carregar os dados do ambiente de testes.</h1>
      </main>
    );
  return (
    <SportsSite
      data={(await response.json()) as SiteData}
      today={sportsToday()}
      page={page}
      preview={false}
    />
  );
}
