import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";

test("ciclo dos eventos em PostgreSQL isolado", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "alpha-lifecycle-"));
  const reservation = createServer();
  await new Promise((resolve, reject) => { reservation.once("error", reject); reservation.listen(0, "127.0.0.1", resolve); });
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const password = randomUUID();
  const postgres = new EmbeddedPostgres({ databaseDir: join(directory, "data"), user: "alpha_test", password,
    port, persistent: false, authMethod: "scram-sha-256", autoRehydrateSymlinks: true, postgresFlags: ["-h", "127.0.0.1"],
    onLog() {}, onError() {} });
  let client;
  let closeDb;
  let started = false;
  try {
    await postgres.initialise();
    await postgres.start();
    started = true;
    process.env.DATABASE_URL = `postgresql://alpha_test:${password}@127.0.0.1:${port}/postgres`;
    process.env.DASHBOARD_URL = "http://localhost:3000";
    process.env.AGENDA_URL = "http://127.0.0.1:3000";
    process.env.ADMIN_PASSWORD = randomUUID();
    process.env.SESSION_SECRET = randomUUID();
    client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    const migrations = new URL("../db/migrations/", import.meta.url);
    for (const name of (await readdir(migrations)).filter(name => /^\d+_[a-z0-9_]+\.sql$/.test(name)).sort()) {
      const migration = await readFile(new URL(name, migrations), "utf8");
      await client.query(migration);
    }
    const agenda = await import("../dist/agenda.js");
    const calendar = await import("../dist/calendar.js");
    const { todayInBelem } = await import("../dist/event-dates.js");
    const { newAdminSession } = await import("../dist/server/admin-session.js");
    const { newPhotographerSession } = await import("../dist/server/photographer-session.js");
    ({ closeDb } = await import("../dist/db/index.js"));
    const adminCookie = `alpha_set_admin=${newAdminSession({ role: "master", subject: "master" })}`;
    const photoId = randomUUID();
    await client.query("INSERT INTO photographers(id,name,email,password_salt,password_hash) VALUES($1,'Teste','teste@example.test','00','00')", [photoId]);
    const session = newPhotographerSession(photoId);
    await client.query("INSERT INTO photographer_sessions(token_hash,photographer_id,expires_at) VALUES($1,$2,$3)", [session.data.tokenHash, photoId, session.data.expiresAt]);
    const photoCookie = `alpha_set_fotografo=${session.token}`;
    const current = todayInBelem();
    const shift = days => new Date(new Date(current + "T12:00:00Z").getTime() + days * 86400000).toISOString().slice(0, 10);
    const request = (path, input, photographer = false, cookie = photographer ? photoCookie : adminCookie) => new Request(`http://localhost:3001/api/${path}`, {
      method: input ? "POST" : "GET", headers: { "x-alpha-set-host": photographer ? "127.0.0.1:3000" : "localhost:3000",
        "content-type": "application/json", cookie }, ...(input ? { body: JSON.stringify(input) } : {}),
    });
    const seedCard = async (date, selection, published = true) => {
      const id = randomUUID();
      await client.query("INSERT INTO events(id,name,date,time,period,sport,published,location) VALUES($1,'Evento teste',$2,'08:00','Manhã','Corrida',$3,'Local')", [id, date, published]);
      if (selection !== undefined) await client.query("INSERT INTO responses(event_id,participant_id,name,available,selection) VALUES($1,$2,'Teste',true,$3)", [id, photoId, selection]);
      return id;
    };
    const oldIds = [];
    for (const selection of [undefined, null, "confirmed", "declined"]) oldIds.push(await seedCard(shift(-1), selection));
    const todayId = await seedCard(current, undefined);
    const futureId = await seedCard(shift(1), "confirmed");
    const options = (await client.query("SELECT id,kind FROM calendar_options WHERE kind IN ('category','status','work_type') ORDER BY name")).rows;
    const series = randomUUID();
    const seedCalendar = async (date, endDate = date) => {
      const id = randomUUID();
      await client.query("INSERT INTO calendar_events(id,name,date,end_date,time,category_id,status_id,work_type_id,series_id) VALUES($1,'Calendário teste',$2,$3,'08:00',$4,$5,$6,$7)",
        [id,date,endDate,...["category","status","work_type"].map(kind => options.find(option => option.kind === kind).id),series]);
      return id;
    };
    const extendedCalendar = await seedCalendar(shift(-1), shift(1));
    const extendedCard = await seedCard(shift(-1), "confirmed");
    await client.query("UPDATE events SET calendar_event_id=$1 WHERE id=$2", [extendedCalendar, extendedCard]);

    await t.test("Belém muda de dia às 03:00 UTC", () => {
      assert.equal(todayInBelem(new Date("2026-12-07T02:59:59Z")), "2026-12-06");
      assert.equal(todayInBelem(new Date("2026-12-07T03:00:00Z")), "2026-12-07");
    });
    await t.test("portal omite todos os passados e mantém hoje, futuro e eventos em andamento", async () => {
      const response = await agenda.GET(request("agenda", null, true));
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.deepEqual(new Set(data.events.map(event => event.id)), new Set([todayId,futureId,extendedCard]));
      assert.equal(data.events.find(event => event.id === extendedCard).endDate, shift(1));
      const admin = await (await agenda.GET(request("agenda"))).json();
      for (const id of oldIds) assert.ok(admin.events.some(event => event.id === id));
    });
    await t.test("resposta atrasada é rejeitada pelo servidor", async () => {
      assert.equal((await agenda.POST(request("agenda", { action: "reply", eventId: oldIds[0], available: true }, true))).status, 404);
      assert.equal((await agenda.POST(request("agenda", { action: "reply", eventId: todayId, available: true }, true))).status, 200);
    });
    await t.test("exclusão exige sessão e versão atual", async () => {
      const input = { action: "remove", id: extendedCalendar, version: 1 };
      assert.equal((await calendar.POST(request("calendario", input, false, ""))).status, 401);
      assert.equal((await calendar.POST(request("calendario", input, true))).status, 404);
      assert.equal((await calendar.POST(request("calendario", { ...input, version: 2 }))).status, 409);
      assert.equal((await client.query("SELECT id FROM events WHERE id=$1", [extendedCard])).rowCount, 1);
    });
    await t.test("falha na exclusão reverte card e respostas na mesma transação", async () => {
      await client.query("CREATE FUNCTION reject_test_delete() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test rollback'; END $$; CREATE TRIGGER reject_delete BEFORE DELETE ON calendar_events FOR EACH ROW EXECUTE FUNCTION reject_test_delete()");
      await assert.rejects(() => calendar.POST(request("calendario", { action: "remove", id: extendedCalendar, version: 1 })));
      assert.equal((await client.query("SELECT id FROM events WHERE id=$1", [extendedCard])).rowCount, 1);
      assert.equal((await client.query("SELECT id FROM responses WHERE event_id=$1", [extendedCard])).rowCount, 1);
      await client.query("DROP TRIGGER reject_delete ON calendar_events; DROP FUNCTION reject_test_delete()");
    });
    await t.test("excluir remove vínculos e mantém as outras ocorrências", async () => {
      const sibling = await seedCalendar(shift(7));
      await client.query("INSERT INTO manual_photographer_assignments(event_id,date_revision,name) VALUES($1,1,'Escala teste')", [extendedCard]);
      assert.equal((await calendar.POST(request("calendario", { action: "remove", id: extendedCalendar, version: 1 }))).status, 200);
      for (const [table, field, id] of [["calendar_events","id",extendedCalendar],["events","id",extendedCard],["responses","event_id",extendedCard],["manual_photographer_assignments","event_id",extendedCard]]) {
        assert.equal((await client.query(`SELECT 1 FROM ${table} WHERE ${field}=$1`, [id])).rowCount, 0);
      }
      assert.equal((await client.query("SELECT id FROM calendar_events WHERE id=$1", [sibling])).rowCount, 1);
      assert.equal((await client.query("SELECT id FROM events WHERE id=$1", [futureId])).rowCount, 1);
      assert.equal((await calendar.POST(request("calendario", { action: "remove", id: extendedCalendar, version: 1 }))).status, 404);
    });
  } finally {
    await closeDb?.();
    await client?.end();
    if (started) await postgres.stop();
    await rm(directory, { recursive: true, force: true });
  }
});
