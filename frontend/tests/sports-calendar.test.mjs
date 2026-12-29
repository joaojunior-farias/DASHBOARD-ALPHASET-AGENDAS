import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarExamples,
  raceMonths,
  registrationErrors,
  registrationWhatsapp,
  calendarEventPath,
  racesByDate,
  calendarWhatsapp,
  isThisWeek,
  kitPriceLabel,
  registrationLabel,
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
    monthRaces(rows, "2026-12", "2026-12-26").map((row) => row.eventDate),
    ["2026-12-27", "2026-12-31"],
  );
  assert.equal(monthRaces(rows, "2027-01", "2026-12-26").length, 1);
  assert.equal(monthRaces(rows, "2027-03", "2026-12-26").length, 0);
  assert.equal(monthRaces([{ ...rows[0], published: false }], "2026-12", "2026-12-26").length, 0);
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

test("inscrições em breve e encerradas bloqueiam WhatsApp sem retirar o evento ou as artes", () => {
  const base = { ...calendarExamples("2027-01-06")[0], demo: false, artworkEnabled: true };
  for (const registrationStatus of ["soon", "closed"]) {
    const event = { ...base, registrationStatus };
    assert.equal(calendarWhatsapp("5591999998888", event), null);
    assert.equal(monthRaces([event], "2027-01", "2027-01-07").length, 1);
    assert.equal(upcomingRaces([event], "2027-01-07")[0].artworkEnabled, true);
  }
  assert.equal(registrationLabel({ ...base, registrationStatus: "soon" }), "Inscrições em breve");
  assert.equal(
    registrationLabel({ ...base, registrationStatus: "closed" }),
    "Inscrições encerradas",
  );
  assert.ok(calendarWhatsapp("5591999998888", { ...base, registrationStatus: "open" }));
  assert.equal(kitPriceLabel(null), "");
  assert.equal(kitPriceLabel(undefined), "");
  assert.equal(kitPriceLabel(0), "Gratuito");
  assert.match(kitPriceLabel(12990), /129,90/);
});
test("evento fica até o fim do dia em Belém e some do site no dia seguinte, preservando o histórico", () => {
  const event = { ...calendarExamples("2027-01-06")[0], startTime: "23:00", featured: true };
  const before = sportsToday(new Date("2027-01-08T02:59:59.999Z"));
  const after = sportsToday(new Date("2027-01-08T03:00:00.000Z"));
  const events = [event];
  assert.equal(before, "2027-01-07");
  assert.equal(after, "2027-01-08");
  assert.equal(monthRaces(events, "2027-01", before).length, 1);
  assert.equal(upcomingRaces(events, before).length, 1);
  assert.equal(monthRaces(events, "2027-01", after).length, 0);
  assert.equal(upcomingRaces(events, after).length, 0);
  assert.equal(events[0], event);
  assert.equal(event.published, true);
});

test("saiba mais preserva rotas públicas e de prévia e aponta para o evento", () => {
  for (const path of ["/esporte/calendario", "/site/previa/esporte/calendario"]) {
    const target = new URL(calendarEventPath(path, "evento 7"), "https://alphasetstudio.com.br");
    assert.equal(target.pathname, path);
    assert.equal(target.searchParams.get("evento"), "evento 7");
    assert.equal(decodeURIComponent(target.hash), "#evento-evento 7");
  }
});
test("eventos simultâneos ficam no mesmo dia sem perder a ordem ou os dias seguintes", () => {
  const base = calendarExamples("2027-01-06")[0];
  const events = Array.from({ length: 7 }, (_, i) => ({
    ...base,
    id: String(i),
    eventDate: i < 5 ? "2027-01-07" : "2027-01-08",
  }));
  const groups = racesByDate(monthRaces(events, "2027-01", "2027-01-06"));
  assert.deepEqual(
    groups.map(({ date, races }) => [date, races.length]),
    [
      ["2027-01-07", 5],
      ["2027-01-08", 2],
    ],
  );
  assert.deepEqual(
    groups.flatMap(({ races }) => races.map((event) => event.id)),
    events.map((event) => event.id),
  );
  assert.deepEqual(racesByDate([]), []);
});

test("calendário abre no primeiro mês com corrida e pula lacunas e viradas de ano", () => {
  const base = calendarExamples("2026-12-29")[0];
  const events = ["2027-03-10", "2027-01-07", "2027-01-09", "2028-01-05"].map(
    (eventDate, index) => ({ ...base, id: String(index), eventDate }),
  );
  events.push({ ...base, id: "past", eventDate: "2026-12-28" });
  events.push({ ...base, id: "draft", eventDate: "2027-02-02", published: false });
  const months = raceMonths(events, "2026-12-29");
  assert.deepEqual(months, ["2027-01", "2027-03", "2028-01"]);
  for (const month of months) assert.ok(monthRaces(events, month, "2026-12-29").length > 0);
  assert.deepEqual(raceMonths([], "2026-12-29"), []);
  assert.deepEqual(raceMonths(events, "2028-01-06"), []);
  assert.deepEqual(raceMonths([{ ...base, eventDate: "2026-12-29" }], "2026-12-29"), ["2026-12"]);
});
test("inscrição exige nome, idade inteira e cidade, com equipe opcional", () => {
  const valid = { name: "Pessoa de Teste", age: "30", city: "Barcarena", team: "" };
  assert.deepEqual(registrationErrors(valid), {});
  assert.deepEqual(Object.keys(registrationErrors({ name: " ", age: "", city: " ", team: "" })), [
    "name",
    "age",
    "city",
  ]);
  for (const age of ["0", "-1", "1.5", "121", "1e2", "abc", ""])
    assert.ok(registrationErrors({ ...valid, age }).age);
  for (const age of ["1", "120"])
    assert.equal(registrationErrors({ ...valid, age }).age, undefined);
  assert.ok(registrationErrors({ ...valid, team: "a".repeat(121) }).team);
});
test("mensagem de inscrição contém os dados validados, preserva o evento e o telefone do organizador", () => {
  const event = {
    ...calendarExamples("2026-12-29")[0],
    demo: false,
    whatsapp: "5591999998888",
    registrationStatus: "open",
  };
  const details = { name: "  Pessoa   de Teste  ", age: "30", city: "Barcarena / PA", team: "" };
  const url = new URL(registrationWhatsapp("5591888887777", event, details));
  assert.equal(url.pathname, "/5591999998888");
  const text = url.searchParams.get("text");
  for (const value of [
    event.title,
    event.startTime,
    event.location,
    "Nome: Pessoa de Teste",
    "Idade: 30 anos",
    "Cidade: Barcarena / PA",
  ])
    assert.ok(text.includes(value));
  assert.equal(text.includes("Equipe:"), false);
  const withTeam = new URL(
    registrationWhatsapp("5591888887777", event, { ...details, team: "Equipe Alpha" }),
  );
  assert.ok(withTeam.searchParams.get("text").includes("Equipe: Equipe Alpha"));
  assert.throws(
    () => registrationWhatsapp("5591888887777", event, { ...details, name: "" }),
    /Preencha/,
  );
  for (const registrationStatus of ["soon", "closed"])
    assert.equal(
      registrationWhatsapp("5591888887777", { ...event, registrationStatus }, details),
      null,
    );
});
