import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requestSite } from "@/server/config";
import { dashboardSession } from "@/server/dashboard-session";
import { WorkCalendar } from "@/features/calendar/work-calendar";
import "@/features/calendar/calendar.css";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; configuracoes?: string }>;
}) {
  const incoming = await headers();
  if (requestSite(incoming)?.kind !== "dashboard") notFound();
  const session = await dashboardSession(incoming);
  if (!session) redirect("/entrar");
  if (!session.permissions.includes("agenda")) notFound();
  const { status, configuracoes } = await searchParams;
  const settings = configuracoes === "1";
  const statusId = typeof status === "string" && !settings ? status : undefined;
  return (
    <WorkCalendar
      key={settings ? "settings" : (statusId ?? "calendar")}
      settings={settings}
      statusId={statusId}
    />
  );
}
