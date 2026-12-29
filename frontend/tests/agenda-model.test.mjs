import assert from "node:assert/strict";
import test from "node:test";
import {
  adminEventState,
  inAdminView,
  isPastEvent,
  today,
} from "../src/features/agenda/agenda-model.ts";
import { calendarStatusId } from "../src/features/calendar/calendar-model.ts";

test("a virada do dia segue Belém, não UTC", () => {
  assert.equal(today(new Date("2026-12-07T02:59:59.999Z")), "2026-12-06");
  assert.equal(today(new Date("2026-12-07T03:00:00.000Z")), "2026-12-07");
});

test("o evento permanece no dia e vence no seguinte, independente da resposta", () => {
  for (const selection of [null, "confirmed", "declined"]) {
    const event = { date: "2026-12-06", reply: { selection } };
    assert.equal(isPastEvent(event, "2026-12-06"), false);
    assert.equal(isPastEvent(event, "2026-12-07"), true);
  }
});

test("eventos com vários dias só vencem depois do último dia", () => {
  const event = { date: "2026-12-05", endDate: "2026-12-07" };
  assert.equal(isPastEvent(event, "2026-12-07"), false);
  assert.equal(isPastEvent(event, "2026-12-08"), true);
  assert.equal(isPastEvent({ date: "2026-12-09", endDate: "2026-12-07" }, "2026-12-08"), false);
});

test("cards ativos, encerrados e concluídos ficam em guias exclusivas", () => {
  const current = "2026-12-07";
  const active = { date: current, closed: false };
  const closed = { date: current, closed: true };
  const past = { date: "2026-12-06", closed: false };
  const pastClosed = { ...past, closed: true };
  assert.deepEqual(
    [active, closed, past, pastClosed].filter((event) => inAdminView(event, "active", current)),
    [active],
  );
  assert.deepEqual(
    [active, closed, past, pastClosed].filter((event) => inAdminView(event, "closed", current)),
    [closed],
  );
  assert.deepEqual(
    [active, closed, past, pastClosed].filter((event) => inAdminView(event, "completed", current)),
    [past, pastClosed],
  );
});

test("evento encerrado passa a concluído na virada do dia e sai dos encerrados", () => {
  const event = { date: "2026-12-06", closed: true };
  const before = today(new Date("2026-12-07T02:59:59.999Z"));
  const after = today(new Date("2026-12-07T03:00:00.000Z"));
  assert.equal(adminEventState(event, before), "closed");
  assert.equal(adminEventState(event, after), "completed");
  assert.equal(inAdminView(event, "closed", after), false);
  assert.equal(inAdminView(event, "completed", after), true);
  assert.equal(inAdminView(event, "active", after), false);
});

test("calendário usa Concluído depois do último dia e o filtro acompanha", () => {
  const event = { date: "2026-12-06", endDate: "2026-12-07", statusId: "confirmado" };
  assert.equal(calendarStatusId(event, "2026-12-07", "concluido"), "confirmado");
  assert.equal(calendarStatusId(event, "2026-12-08", "concluido"), "concluido");
  assert.equal(
    adminEventState({ ...event, closed: false, completed: true }, "2026-12-06"),
    "completed",
  );
});
