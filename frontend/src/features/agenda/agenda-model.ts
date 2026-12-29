export const SPORTS = ["Bike", "Corrida", "Trilha", "Outro"] as const;
export const PERIODS = ["Manhã", "Tarde", "Noite"] as const;

export type Sport = (typeof SPORTS)[number];
export type Period = (typeof PERIODS)[number];
export type EventDetails = {
  name: string;
  date: string;
  time: string;
  meetingTime: string | null;
  distancesKm: number[];
  period: Period;
  sport: Sport;
  location: string;
};
export type AgendaEvent = Omit<EventDetails, "location"> & {
  id: string;
  location: string | null;
  dateRevision: number;
  published: boolean;
  endDate?: string;
  completed?: boolean;
};
export type Reply = {
  name: string;
  available: boolean;
  assignedByAdmin?: boolean;
  selection: "confirmed" | "declined" | null;
};
export type AdminReply = Reply & { id: string; accountId: string | null };
export type PhotographerEvent = AgendaEvent & { reply: Reply | null; needsReconfirmation: boolean };
export type AdminEvent = AgendaEvent & {
  hasBeenPublished: boolean;
  closed: boolean;
  audience: "team" | "selected";
  audienceVersion: number;
  recipientIds: string[];
  replies: AdminReply[];
  manual: { id: string; name: string }[];
  selectionVersion?: string;
};
export type PhotographerAgenda = { events: PhotographerEvent[] };
export type AdminAgenda = { events: AdminEvent[]; invite: string };

const monthFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const monthNameFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  timeZone: "UTC",
});
const weekdayFormatter = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  timeZone: "UTC",
});
const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const cityDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Belem" });

function utcDate(date: string) {
  return new Date(date + "T12:00:00Z");
}

export function today(now = new Date()) {
  return cityDate.format(now);
}

export function isPastEvent(event: { date: string; endDate?: string }, currentDate = today()) {
  return event.date < currentDate && (!event.endDate || event.endDate < currentDate);
}

export function adminEventState(
  event: Pick<AdminEvent, "date" | "endDate" | "completed" | "closed">,
  currentDate: string,
): "active" | "closed" | "completed" {
  if (event.completed || isPastEvent(event, currentDate)) return "completed";
  return event.closed ? "closed" : "active";
}

export function inAdminView(
  event: AdminEvent,
  view: "active" | "closed" | "completed",
  currentDate: string,
) {
  return adminEventState(event, currentDate) === view;
}

export function monthLabel(month: string, withYear = true) {
  const formatter = withYear ? monthFormatter : monthNameFormatter;
  const label = formatter.format(utcDate(month + "-01"));
  return label[0].toUpperCase() + label.slice(1);
}

export function shiftMonth(month: string, step: number) {
  const date = utcDate(month + "-01");
  date.setUTCMonth(date.getUTCMonth() + step);
  return date.toISOString().slice(0, 7);
}

export function describeDate(date: string) {
  const value = utcDate(date);
  return { weekday: weekdayFormatter.format(value), dayMonth: dateFormatter.format(value) };
}

export function suggestedPeriod(time: string): Period {
  if (time < "06:00" || time >= "18:00") return "Noite";
  return time < "12:00" ? "Manhã" : "Tarde";
}

export function validDate(date: string) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(date)) return false;
  const value = utcDate(date);
  return Number.isFinite(value.getTime()) && value.toISOString().slice(0, 10) === date;
}
