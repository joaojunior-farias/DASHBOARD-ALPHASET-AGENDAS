import type { SiteCalendarEvent } from "@/features/public-site/shared/company-model";
export function sportsToday(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Belem" }).format(now);
}
export function dateLabel(date: string) {
  return date.split("-").reverse().join("/");
}
export function shiftMonth(month: string, amount: number) {
  const [year, number] = month.split("-").map(Number);
  const value = new Date(Date.UTC(year, number - 1 + amount, 1));
  return value.toISOString().slice(0, 7);
}
export function monthLabel(month: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "-01T12:00:00Z"));
}
export function eventOrder(a: SiteCalendarEvent, b: SiteCalendarEvent) {
  return (
    a.eventDate.localeCompare(b.eventDate) ||
    a.startTime.localeCompare(b.startTime) ||
    a.id.localeCompare(b.id)
  );
}
export function upcomingRaces(events: SiteCalendarEvent[], today: string) {
  return events
    .filter((event) => event.published && event.eventDate >= today)
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || eventOrder(a, b))
    .slice(0, 4);
}
export function monthRaces(events: SiteCalendarEvent[], month: string, today = sportsToday()) {
  return events
    .filter(
      (event) =>
        event.published && event.eventDate >= today && event.eventDate.startsWith(month + "-"),
    )
    .sort(eventOrder);
}
/** Mantém o destino público ou de prévia e identifica o evento no calendário. */
export function calendarEventPath(path: string, eventId: string) {
  return `${path}?evento=${encodeURIComponent(eventId)}#evento-${encodeURIComponent(eventId)}`;
}
export function racesByDate(events: SiteCalendarEvent[]) {
  const days = new Map<string, SiteCalendarEvent[]>();
  for (const event of events) {
    const rows = days.get(event.eventDate) || [];
    rows.push(event);
    days.set(event.eventDate, rows);
  }
  return [...days].map(([date, races]) => ({ date, races }));
}
export function isThisWeek(date: string, today: string) {
  const day = new Date(today + "T12:00:00Z"),
    weekDay = (day.getUTCDay() + 6) % 7;
  day.setUTCDate(day.getUTCDate() - weekDay);
  const first = day.toISOString().slice(0, 10);
  day.setUTCDate(day.getUTCDate() + 6);
  return date >= first && date <= day.toISOString().slice(0, 10);
}
export function kitPriceLabel(cents: number | null | undefined) {
  if (cents == null) return "";
  return cents === 0
    ? "Gratuito"
    : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}
export function registrationLabel(event: SiteCalendarEvent) {
  return event.registrationStatus === "soon"
    ? "Inscrições em breve"
    : event.registrationStatus === "closed"
      ? "Inscrições encerradas"
      : "Inscrições abertas";
}
export function calendarWhatsapp(phone: string, event: SiteCalendarEvent) {
  if (event.registrationStatus === "soon" || event.registrationStatus === "closed") return null;
  const url = new URL(`https://wa.me/${event.whatsapp || phone}`);
  url.searchParams.set(
    "text",
    `Olá!${event.demo ? " Estou testando o calendário da prévia (evento de demonstração)." : ""} Quero informações sobre a inscrição no evento ${event.title}.\n\nData: ${dateLabel(event.eventDate)}\nLargada: ${event.startTime}\nLocal: ${event.location}, ${event.city}\nPercursos: ${event.distances}`,
  );
  return url.href;
}
export function calendarExamples(today: string): SiteCalendarEvent[] {
  return [
    "ALPHA RUN • NOVA LARGADA",
    "TREINÃO DA ORLA",
    "DESAFIO CARIPI",
    "CIRCUITO ALPHA TRAIL",
  ].map((title, index) => {
    const date = new Date(today + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + [1, 5, 12, 39][index]);
    return {
      id: `calendar-demo-${index}`,
      title,
      eventDate: date.toISOString().slice(0, 10),
      gatheringTime: "05:30",
      startTime: index === 1 ? "06:30" : "06:00",
      location: index % 2 ? "Orla de Vila dos Cabanos" : "Praia do Caripi",
      city: "Barcarena • PA",
      modality: index === 3 ? "Corrida de trilha" : "Corrida de rua",
      distances: index === 2 ? "5 km • 10 km" : "5 km",
      whatsapp: "",
      coverAssetId: null,
      coverRemoteUrl: "",
      coverUrl: "/capa-corrida.jpg",
      published: true,
      version: 1,
      demo: true,
    };
  });
}
