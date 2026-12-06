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
    const users = await import("../dist/users.js");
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
    await t.test("eventos passados usam o status Concluído no calendário e no dashboard", async () => {
      const calendarId = await seedCalendar(shift(-1));
      const calendarRequest = request("calendario");
      const result = await calendar.GET(new Request(calendarRequest.url + "?mes=" + shift(-1).slice(0, 7), { headers: calendarRequest.headers }));
      const data = await result.json();
      const completed = data.options.find(option => option.code === "completed");
      assert.ok(completed);
      assert.equal(data.events.find(event => event.id === calendarId).statusId, completed.id);
      const admin = await (await agenda.GET(request("agenda"))).json();
      assert.equal(admin.events.find(event => event.id === oldIds[0]).completed, true);
      assert.equal(admin.events.find(event => event.id === todayId).completed, false);
    });

    const guestId = randomUUID();
    await client.query("INSERT INTO photographers(id,name,email,password_salt,password_hash,only_selected_events) VALUES($1,'Convidado','convidado@example.test','00','00',true)", [guestId]);
    const guestSession = newPhotographerSession(guestId);
    await client.query("INSERT INTO photographer_sessions(token_hash,photographer_id,expires_at) VALUES($1,$2,$3)", [guestSession.data.tokenHash, guestId, guestSession.data.expiresAt]);
    const guestCookie = `alpha_set_fotografo=${guestSession.token}`;
    const operatorId = randomUUID();
    await client.query("INSERT INTO dashboard_users(id,username_key,password_salt,password_hash) VALUES($1,'operador_teste','00','00')", [operatorId]);
    const operatorCookie = `alpha_set_admin=${newAdminSession({ role: "operator", subject: operatorId, version: 1 })}`;
    const restrictedCard = await seedCard(current, undefined, false);
    await t.test("fotógrafo restrito não vê publicações gerais nem acessa por ID", async () => {
      const list = await (await agenda.GET(request("agenda", null, true, guestCookie))).json();
      assert.deepEqual(list.events, []);
      assert.equal((await agenda.POST(request("agenda", { action: "reply", eventId: todayId, available: true }, true, guestCookie))).status, 404);
    });
    await t.test("publicar para selecionados limita leitura e resposta no servidor", async () => {
      const published = await agenda.POST(request("agenda", { action: "publish", eventId: restrictedCard, audienceVersion: 1, audience: "selected", recipientIds: [guestId] }));
      assert.equal(published.status, 200);
      const normal = await (await agenda.GET(request("agenda", null, true))).json();
      assert.equal(normal.events.some(event => event.id === restrictedCard), false);
      const guest = await (await agenda.GET(request("agenda", null, true, guestCookie))).json();
      assert.equal(guest.events.some(event => event.id === restrictedCard), true);
      assert.equal((await agenda.POST(request("agenda", { action: "reply", eventId: restrictedCard, available: true }, true))).status, 404);
      assert.equal((await agenda.POST(request("agenda", { action: "reply", eventId: restrictedCard, available: true }, true, guestCookie))).status, 200);
    });
    await t.test("trocar público revoga acesso mesmo após uma resposta e protege alterações concorrentes", async () => {
      const change = { action: "audience", eventId: restrictedCard, audienceVersion: 2, audience: "selected", recipientIds: [photoId] };
      assert.equal((await agenda.POST(request("agenda", change))).status, 200);
      assert.equal((await agenda.POST(request("agenda", change))).status, 409);
      const guest = await (await agenda.GET(request("agenda", null, true, guestCookie))).json();
      assert.equal(guest.events.some(event => event.id === restrictedCard), false);
      assert.equal((await agenda.POST(request("agenda", { action: "reply", eventId: restrictedCard, available: false }, true, guestCookie))).status, 404);
      assert.equal((await client.query("SELECT id FROM responses WHERE event_id=$1 AND participant_id=$2", [restrictedCard, guestId])).rowCount, 1);
    });
    await t.test("modo individual é alterado só pelo master e afeta a sessão atual", async () => {
      const choice = { action: "visibility", id: photoId, onlySelectedEvents: true };
      assert.equal((await users.POST(request("usuarios", choice, false, operatorCookie))).status, 403);
      assert.equal((await users.POST(request("usuarios", choice))).status, 200);
      const list = await (await agenda.GET(request("agenda", null, true))).json();
      assert.deepEqual(list.events.map(event => event.id), [restrictedCard]);
      assert.equal((await users.POST(request("usuarios", { ...choice, onlySelectedEvents: false }))).status, 200);
    });
    await t.test("público inválido ou vazio não publica evento", async () => {
      const input = { action: "publish", eventId: restrictedCard, audienceVersion: 3, audience: "selected" };
      assert.equal((await agenda.POST(request("agenda", { ...input, recipientIds: [] }))).status, 400);
      assert.equal((await agenda.POST(request("agenda", { ...input, recipientIds: [randomUUID()] }))).status, 409);
      assert.equal((await agenda.POST(request("agenda", { ...input, recipientIds: [photoId, photoId] }))).status, 400);
    });
    await t.test("excluir usuário revoga sessões e permissões preservando participações", async () => {
      await client.query("INSERT INTO event_recipients(event_id,photographer_id) VALUES($1,$2)", [restrictedCard, guestId]);
      const remove = { action: "remove", kind: "photographer", id: guestId };
      assert.equal((await users.POST(request("usuarios", remove, false, operatorCookie))).status, 403);
      assert.equal((await users.POST(request("usuarios", remove))).status, 200);
      assert.equal((await agenda.GET(request("agenda", null, true, guestCookie))).status, 401);
      assert.equal((await client.query("SELECT 1 FROM event_recipients WHERE photographer_id=$1", [guestId])).rowCount, 0);
      assert.equal((await client.query("SELECT 1 FROM responses WHERE participant_id=$1", [guestId])).rowCount, 1);
      assert.equal((await users.POST(request("usuarios", { action: "remove", kind: "operator", id: "master" }))).status, 400);
      assert.equal((await users.POST(request("usuarios", { action: "remove", kind: "operator", id: operatorId }))).status, 200);
      assert.equal((await agenda.GET(request("agenda", null, false, operatorCookie))).status, 401);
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
