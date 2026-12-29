import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarExamples,
  calendarWhatsapp,
  isThisWeek,
  monthLabel,
  monthRaces,
  shiftMonth,
  sportsToday,
  upcomingRaces,
} from "../src/features/public-site/sports/sports-calendar-model.ts";

test("destaques usam os quatro próximos eventos publicados, com a semana primeiro", () => {
  const base = calendarExamples("2026-12-26")[0];
  const dates = [
    "2027-01-05",
    "2026-12-27",
    "2026-12-31",
    "2026-12-25",
    "2026-12-29",
    "2027-01-10",
  ];
  const rows = dates.map((eventDate, i) => ({ ...base, id: String(i), eventDate }));
  rows.push({ ...base, id: "draft", published: false, eventDate: "2026-12-26" });
  const original = rows.map((row) => row.id);
  assert.deepEqual(
    upcomingRaces(rows, "2026-12-26").map((row) => row.eventDate),
    ["2026-12-27", "2026-12-29", "2026-12-31", "2027-01-05"],
  );
  assert.deepEqual(
    rows.map((row) => row.id),
    original,
  );
  assert.equal(isThisWeek("2026-12-27", "2026-12-26"), true);
  assert.equal(isThisWeek("2026-12-28", "2026-12-26"), false);
  assert.equal(upcomingRaces([{ ...base, eventDate: "2026-12-25" }], "2026-12-26").length, 0);
});

test("calendário separa meses e navega entre anos sem perder eventos", () => {
  const rows = calendarExamples("2026-12-26");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
  assert.equal(shiftMonth("2028-03", -1), "2028-02");
  assert.match(monthLabel("2027-01"), /janeiro.*2027/);
  assert.deepEqual(
    monthRaces(rows, "2026-12").map((row) => row.eventDate),
    ["2026-12-27", "2026-12-31"],
  );
  assert.equal(monthRaces(rows, "2027-01").length, 1);
  assert.equal(monthRaces(rows, "2027-03").length, 0);
  assert.equal(monthRaces([{ ...rows[0], published: false }], "2026-12").length, 0);
  assert.equal(sportsToday(new Date("2026-12-27T02:59:00Z")), "2026-12-26");
});

test("inscrição abre somente o rascunho do WhatsApp, identificando exemplos", () => {
  const event = calendarExamples("2026-12-26")[0];
  const url = new URL(calendarWhatsapp("5591982257330", event));
  assert.equal(url.origin, "https://wa.me");
  assert.equal(url.pathname, "/5591982257330");
  const message = url.searchParams.get("text");
  assert.match(message, /evento de demonstração/);
  for (const value of [event.title, "27/12/2026", event.startTime, event.location, event.distances])
    assert.ok(message.includes(value));
  assert.equal(
    new URL(calendarWhatsapp("5591982257330", { ...event, demo: false })).searchParams
      .get("text")
      .includes("demonstração"),
    false,
  );
});

test("destaques manuais têm prioridade e vagas restantes acompanham os próximos eventos", () => {
  const rows = calendarExamples("2026-12-26").map((e, i) => ({
    ...e,
    id: String(i),
    demo: false,
    featured: false,
  }));
  rows.push({ ...rows[0], id: "late", eventDate: "2027-03-20", featured: true });
  assert.deepEqual(
    upcomingRaces(rows, "2026-12-26").map((e) => e.id),
    ["late", "0", "1", "2"],
  );
  rows.push({ ...rows[0], id: "new-january", eventDate: "2027-01-02" });
  assert.deepEqual(
    upcomingRaces(rows, "2026-12-26").map((e) => e.id),
    ["late", "0", "1", "new-january"],
  );
  assert.equal(
    upcomingRaces(
      [{ ...rows[0], eventDate: "2026-12-25", featured: true }, ...rows.slice(1)],
      "2026-12-26",
    ).some((e) => e.id === "0"),
    false,
  );
  assert.equal(
    upcomingRaces([{ ...rows[0], published: false, featured: true }], "2026-12-26").length,
    0,
  );
});
test("inscrição usa o WhatsApp específico do organizador quando informado", () => {
  const event = { ...calendarExamples("2026-12-26")[0], demo: false, whatsapp: "5591999998888" };
  const url = new URL(calendarWhatsapp("5591888887777", event));
  assert.equal(url.pathname, "/5591999998888");
  assert.match(url.searchParams.get("text"), /Quero informações/);
  assert.equal(url.searchParams.get("text").includes("Alpha Set!"), false);
});
