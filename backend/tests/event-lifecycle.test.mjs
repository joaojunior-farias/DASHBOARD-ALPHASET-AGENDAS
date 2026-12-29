import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { deflateSync } from "node:zlib";

function transparentPng(width, height) {
  const crc = (bytes) => {
    let value = 0xffffffff;
    for (const byte of bytes) {
      value ^= byte;
      for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    }
    return (value ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]),
      size = Buffer.alloc(4),
      checksum = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    checksum.writeUInt32BE(crc(body));
    return Buffer.concat([size, body, checksum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return (
    "data:image/png;base64," +
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(Buffer.alloc((width * 4 + 1) * height))),
      chunk("IEND", Buffer.alloc(0)),
    ]).toString("base64")
  );
}

test("ciclo dos eventos em PostgreSQL isolado", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "alpha-lifecycle-"));
  const reservation = createServer();
  await new Promise((resolve, reject) => {
    reservation.once("error", reject);
    reservation.listen(0, "127.0.0.1", resolve);
  });
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  const password = randomUUID();
  const postgres = new EmbeddedPostgres({
    databaseDir: join(directory, "data"),
    user: "alpha_test",
    password,
    port,
    persistent: false,
    authMethod: "scram-sha-256",
    autoRehydrateSymlinks: true,
    postgresFlags: ["-h", "127.0.0.1"],
    onLog() {},
    onError() {},
  });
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
    for (const name of (await readdir(migrations))
      .filter((name) => /^\d+_[a-z0-9_]+\.sql$/.test(name))
      .sort()) {
      const migration = await readFile(new URL(name, migrations), "utf8");
      await client.query(migration);
    }
    const agenda = await import("../dist/modules/agenda/agenda.routes.js");
    const calendar = await import("../dist/modules/calendar/calendar.routes.js");
    const users = await import("../dist/modules/users/users.routes.js");
    const { todayInBelem } = await import("../dist/shared/dates/event-dates.js");
    const { newAdminSession } = await import("../dist/shared/auth/admin-session.js");
    const { newPhotographerSession } =
      await import("../dist/modules/photographers/session.service.js");
    ({ closeDb } = await import("../dist/infrastructure/database/index.js"));
    const adminCookie = `alpha_set_admin=${await newAdminSession({ role: "master", subject: "master" })}`;
    const photoId = randomUUID();
    await client.query(
      "INSERT INTO photographers(id,name,email,password_salt,password_hash) VALUES($1,'Teste','teste@example.test','00','00')",
      [photoId],
    );
    const session = newPhotographerSession(photoId);
    await client.query(
      "INSERT INTO photographer_sessions(token_hash,photographer_id,expires_at) VALUES($1,$2,$3)",
      [session.data.tokenHash, photoId, session.data.expiresAt],
    );
    const photoCookie = `alpha_set_fotografo=${session.token}`;
    const current = todayInBelem();
    const shift = (days) =>
      new Date(new Date(current + "T12:00:00Z").getTime() + days * 86400000)
        .toISOString()
        .slice(0, 10);
    const request = (
      path,
      input,
      photographer = false,
      cookie = photographer ? photoCookie : adminCookie,
    ) =>
      new Request(`http://localhost:3001/api/${path}`, {
        method: input ? "POST" : "GET",
        headers: {
          "x-alpha-set-host": photographer ? "127.0.0.1:3000" : "localhost:3000",
          "content-type": "application/json",
          origin: photographer ? process.env.AGENDA_URL : process.env.DASHBOARD_URL,
          cookie,
        },
        ...(input ? { body: JSON.stringify(input) } : {}),
      });
    const seedCard = async (date, selection, published = true) => {
      const id = randomUUID();
      await client.query(
        "INSERT INTO events(id,name,date,time,period,sport,published,location) VALUES($1,'Evento teste',$2,'08:00','Manhã','Corrida',$3,'Local')",
        [id, date, published],
      );
      if (selection !== undefined)
        await client.query(
          "INSERT INTO responses(event_id,participant_id,name,available,selection) VALUES($1,$2,'Teste',true,$3)",
          [id, photoId, selection],
        );
      return id;
    };
    const oldIds = [];
    for (const selection of [undefined, null, "confirmed", "declined"])
      oldIds.push(await seedCard(shift(-1), selection));
    const todayId = await seedCard(current, undefined);
    const futureId = await seedCard(shift(1), "confirmed");
    const options = (
      await client.query(
        "SELECT id,kind FROM calendar_options WHERE kind IN ('category','status','work_type') ORDER BY name",
      )
    ).rows;
    const series = randomUUID();
    const seedCalendar = async (date, endDate = date) => {
      const id = randomUUID();
      await client.query(
        "INSERT INTO calendar_events(id,name,date,end_date,time,category_id,status_id,work_type_id,series_id) VALUES($1,'Calendário teste',$2,$3,'08:00',$4,$5,$6,$7)",
        [
          id,
          date,
          endDate,
          ...["category", "status", "work_type"].map(
            (kind) => options.find((option) => option.kind === kind).id,
          ),
          series,
        ],
      );
      return id;
    };
    const extendedCalendar = await seedCalendar(shift(-1), shift(1));
    const extendedCard = await seedCard(shift(-1), "confirmed");
    await client.query("UPDATE events SET calendar_event_id=$1 WHERE id=$2", [
      extendedCalendar,
      extendedCard,
    ]);

    await t.test("Belém muda de dia às 03:00 UTC", () => {
      assert.equal(todayInBelem(new Date("2026-12-07T02:59:59Z")), "2026-12-06");
      assert.equal(todayInBelem(new Date("2026-12-07T03:00:00Z")), "2026-12-07");
    });
    await t.test(
      "portal omite todos os passados e mantém hoje, futuro e eventos em andamento",
      async () => {
        const response = await agenda.GET(request("agenda", null, true));
        assert.equal(response.status, 200);
        const data = await response.json();
        assert.deepEqual(
          new Set(data.events.map((event) => event.id)),
          new Set([todayId, futureId, extendedCard]),
        );
        assert.equal(data.events.find((event) => event.id === extendedCard).endDate, shift(1));
        const admin = await (await agenda.GET(request("agenda"))).json();
        for (const id of oldIds) assert.ok(admin.events.some((event) => event.id === id));
      },
    );
    await t.test("resposta atrasada é rejeitada pelo servidor", async () => {
      assert.equal(
        (
          await agenda.POST(
            request("agenda", { action: "reply", eventId: oldIds[0], available: true }, true),
          )
        ).status,
        404,
      );
      assert.equal(
        (
          await agenda.POST(
            request("agenda", { action: "reply", eventId: todayId, available: true }, true),
          )
        ).status,
        200,
      );
    });
    await t.test(
      "eventos passados usam o status Concluído no calendário e no dashboard",
      async () => {
        const calendarId = await seedCalendar(shift(-1));
        const calendarRequest = request("calendario");
        const result = await calendar.GET(
          new Request(calendarRequest.url + "?mes=" + shift(-1).slice(0, 7), {
            headers: calendarRequest.headers,
          }),
        );
        const data = await result.json();
        const completed = data.options.find((option) => option.code === "completed");
        assert.ok(completed);
        assert.equal(data.events.find((event) => event.id === calendarId).statusId, completed.id);
        const admin = await (await agenda.GET(request("agenda"))).json();
        assert.equal(admin.events.find((event) => event.id === oldIds[0]).completed, true);
        assert.equal(admin.events.find((event) => event.id === todayId).completed, false);
      },
    );

    const guestId = randomUUID();
    await client.query(
      "INSERT INTO photographers(id,name,email,password_salt,password_hash,only_selected_events) VALUES($1,'Convidado','convidado@example.test','00','00',true)",
      [guestId],
    );
    const guestSession = newPhotographerSession(guestId);
    await client.query(
      "INSERT INTO photographer_sessions(token_hash,photographer_id,expires_at) VALUES($1,$2,$3)",
      [guestSession.data.tokenHash, guestId, guestSession.data.expiresAt],
    );
    const guestCookie = `alpha_set_fotografo=${guestSession.token}`;
    const operatorId = randomUUID();
    await client.query(
      "INSERT INTO dashboard_users(id,username_key,password_salt,password_hash) VALUES($1,'operador_teste','00','00')",
      [operatorId],
    );
    const operatorCookie = `alpha_set_admin=${await newAdminSession({ role: "operator", subject: operatorId, version: 1 })}`;
    await t.test("monitoramento exige host do dashboard e permissão administrativa", async () => {
      const monitor = await import("../dist/modules/monitoring/monitoring.routes.js");
      assert.equal((await monitor.GET(request("monitoramento", null, true))).status, 404);
      assert.equal((await monitor.GET(request("monitoramento", null, false, ""))).status, 401);
      assert.equal(
        (await monitor.GET(request("monitoramento", null, false, operatorCookie))).status,
        403,
      );
      const response = await monitor.GET(request("monitoramento"));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      assert.equal((await response.json()).status, "not_configured");
    });
    const restrictedCard = await seedCard(current, undefined, false);
    await t.test("fotógrafo restrito não vê publicações gerais nem acessa por ID", async () => {
      const list = await (await agenda.GET(request("agenda", null, true, guestCookie))).json();
      assert.deepEqual(list.events, []);
      assert.equal(
        (
          await agenda.POST(
            request(
              "agenda",
              { action: "reply", eventId: todayId, available: true },
              true,
              guestCookie,
            ),
          )
        ).status,
        404,
      );
    });
    await t.test("publicar para selecionados limita leitura e resposta no servidor", async () => {
      const published = await agenda.POST(
        request("agenda", {
          action: "publish",
          eventId: restrictedCard,
          audienceVersion: 1,
          audience: "selected",
          recipientIds: [guestId],
        }),
      );
      assert.equal(published.status, 200);
      const normal = await (await agenda.GET(request("agenda", null, true))).json();
      assert.equal(
        normal.events.some((event) => event.id === restrictedCard),
        false,
      );
      const guest = await (await agenda.GET(request("agenda", null, true, guestCookie))).json();
      assert.equal(
        guest.events.some((event) => event.id === restrictedCard),
        true,
      );
      assert.equal(
        (
          await agenda.POST(
            request("agenda", { action: "reply", eventId: restrictedCard, available: true }, true),
          )
        ).status,
        404,
      );
      assert.equal(
        (
          await agenda.POST(
            request(
              "agenda",
              { action: "reply", eventId: restrictedCard, available: true },
              true,
              guestCookie,
            ),
          )
        ).status,
        200,
      );
    });
    await t.test(
      "trocar público revoga acesso mesmo após uma resposta e protege alterações concorrentes",
      async () => {
        const change = {
          action: "audience",
          eventId: restrictedCard,
          audienceVersion: 2,
          audience: "selected",
          recipientIds: [photoId],
        };
        assert.equal((await agenda.POST(request("agenda", change))).status, 200);
        assert.equal((await agenda.POST(request("agenda", change))).status, 409);
        const guest = await (await agenda.GET(request("agenda", null, true, guestCookie))).json();
        assert.equal(
          guest.events.some((event) => event.id === restrictedCard),
          false,
        );
        assert.equal(
          (
            await agenda.POST(
              request(
                "agenda",
                { action: "reply", eventId: restrictedCard, available: false },
                true,
                guestCookie,
              ),
            )
          ).status,
          404,
        );
        assert.equal(
          (
            await client.query("SELECT id FROM responses WHERE event_id=$1 AND participant_id=$2", [
              restrictedCard,
              guestId,
            ])
          ).rowCount,
          1,
        );
      },
    );
    await t.test("modo individual é alterado só pelo master e afeta a sessão atual", async () => {
      const choice = { action: "visibility", id: photoId, onlySelectedEvents: true };
      assert.equal(
        (await users.POST(request("usuarios", choice, false, operatorCookie))).status,
        403,
      );
      assert.equal((await users.POST(request("usuarios", choice))).status, 200);
      const list = await (await agenda.GET(request("agenda", null, true))).json();
      assert.deepEqual(
        list.events.map((event) => event.id),
        [restrictedCard],
      );
      assert.equal(
        (await users.POST(request("usuarios", { ...choice, onlySelectedEvents: false }))).status,
        200,
      );
    });
    await t.test("público inválido ou vazio não publica evento", async () => {
      const input = {
        action: "publish",
        eventId: restrictedCard,
        audienceVersion: 3,
        audience: "selected",
      };
      assert.equal(
        (await agenda.POST(request("agenda", { ...input, recipientIds: [] }))).status,
        400,
      );
      assert.equal(
        (await agenda.POST(request("agenda", { ...input, recipientIds: [randomUUID()] }))).status,
        409,
      );
      assert.equal(
        (await agenda.POST(request("agenda", { ...input, recipientIds: [photoId, photoId] })))
          .status,
        400,
      );
    });
    await t.test(
      "excluir usuário revoga sessões e permissões preservando participações",
      async () => {
        await client.query("INSERT INTO event_recipients(event_id,photographer_id) VALUES($1,$2)", [
          restrictedCard,
          guestId,
        ]);
        const remove = { action: "remove", kind: "photographer", id: guestId };
        assert.equal(
          (await users.POST(request("usuarios", remove, false, operatorCookie))).status,
          403,
        );
        assert.equal((await users.POST(request("usuarios", remove))).status, 200);
        assert.equal((await agenda.GET(request("agenda", null, true, guestCookie))).status, 401);
        assert.equal(
          (await client.query("SELECT 1 FROM event_recipients WHERE photographer_id=$1", [guestId]))
            .rowCount,
          0,
        );
        assert.equal(
          (await client.query("SELECT 1 FROM responses WHERE participant_id=$1", [guestId]))
            .rowCount,
          1,
        );
        assert.equal(
          (
            await users.POST(
              request("usuarios", { action: "remove", kind: "operator", id: "master" }),
            )
          ).status,
          400,
        );
        assert.equal(
          (
            await users.POST(
              request("usuarios", { action: "remove", kind: "operator", id: operatorId }),
            )
          ).status,
          200,
        );
        assert.equal(
          (await agenda.GET(request("agenda", null, false, operatorCookie))).status,
          401,
        );
      },
    );
    await t.test("exclusão exige sessão e versão atual", async () => {
      const input = { action: "remove", id: extendedCalendar, version: 1 };
      assert.equal((await calendar.POST(request("calendario", input, false, ""))).status, 401);
      assert.equal((await calendar.POST(request("calendario", input, true))).status, 404);
      assert.equal(
        (await calendar.POST(request("calendario", { ...input, version: 2 }))).status,
        409,
      );
      assert.equal(
        (await client.query("SELECT id FROM events WHERE id=$1", [extendedCard])).rowCount,
        1,
      );
    });
    await t.test("falha na exclusão reverte card e respostas na mesma transação", async () => {
      await client.query(
        "CREATE FUNCTION reject_test_delete() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test rollback'; END $$; CREATE TRIGGER reject_delete BEFORE DELETE ON calendar_events FOR EACH ROW EXECUTE FUNCTION reject_test_delete()",
      );
      await assert.rejects(() =>
        calendar.POST(
          request("calendario", { action: "remove", id: extendedCalendar, version: 1 }),
        ),
      );
      assert.equal(
        (await client.query("SELECT id FROM events WHERE id=$1", [extendedCard])).rowCount,
        1,
      );
      assert.equal(
        (await client.query("SELECT id FROM responses WHERE event_id=$1", [extendedCard])).rowCount,
        1,
      );
      await client.query(
        "DROP TRIGGER reject_delete ON calendar_events; DROP FUNCTION reject_test_delete()",
      );
    });
    await t.test("excluir remove vínculos e mantém as outras ocorrências", async () => {
      const sibling = await seedCalendar(shift(7));
      await client.query(
        "INSERT INTO manual_photographer_assignments(event_id,date_revision,name) VALUES($1,1,'Escala teste')",
        [extendedCard],
      );
      assert.equal(
        (
          await calendar.POST(
            request("calendario", { action: "remove", id: extendedCalendar, version: 1 }),
          )
        ).status,
        200,
      );
      for (const [table, field, id] of [
        ["calendar_events", "id", extendedCalendar],
        ["events", "id", extendedCard],
        ["responses", "event_id", extendedCard],
        ["manual_photographer_assignments", "event_id", extendedCard],
      ]) {
        assert.equal(
          (await client.query(`SELECT 1 FROM ${table} WHERE ${field}=$1`, [id])).rowCount,
          0,
        );
      }
      assert.equal(
        (await client.query("SELECT id FROM calendar_events WHERE id=$1", [sibling])).rowCount,
        1,
      );
      assert.equal(
        (await client.query("SELECT id FROM events WHERE id=$1", [futureId])).rowCount,
        1,
      );
      assert.equal(
        (
          await calendar.POST(
            request("calendario", { action: "remove", id: extendedCalendar, version: 1 }),
          )
        ).status,
        404,
      );
    });
    process.env.SITE_URL = "https://alphasetstudio.com.br";
    const website = await import("../dist/modules/site/site.routes.js");
    const { metadataFromHtml, permittedPreviewUrl, publicAddress } =
      await import("../dist/integrations/album-platforms/link-preview.service.js");
    const { defaultSiteSettings } = await import("../dist/modules/site/site.model.js");
    const publicRequest = (path = "site", input) =>
      new Request(`https://api.example.test/api/${path}`, {
        method: input ? "POST" : "GET",
        headers: {
          "x-alpha-set-host": "alphasetstudio.com.br",
          "content-type": "application/json",
        },
        ...(input ? { body: JSON.stringify(input) } : {}),
      });
    const gallery = {
      action: "save",
      id: randomUUID(),
      version: 0,
      title: "Galeria de teste",
      eventDate: shift(-2),
      city: "Barcarena",
      category: "Corrida",
      segment: "sports",
      externalUrl: "https://alphaset.fotop.com/fotos/evento-teste",
      coverAssetId: null,
      coverRemoteUrl: "",
      published: false,
      featured: false,
      sortOrder: 0,
    };
    const png =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aFlsAAAAASUVORK5CYII=";
    await t.test("site público não libera APIs privadas nem gravações", async () => {
      assert.equal((await website.GET(publicRequest())).status, 200);
      assert.equal((await website.POST(publicRequest("site", gallery))).status, 404);
      assert.equal((await website.GET(request("site", null, true))).status, 404);
      assert.equal((await website.POST(request("site", gallery, false, ""))).status, 401);
      assert.equal((await website.GET(request("site", null, false, ""))).status, 401);
      assert.equal((await agenda.GET(publicRequest("agenda"))).status, 404);
      const cross = request("site", gallery);
      cross.headers.set("origin", "https://evil.example");
      assert.equal((await website.POST(cross)).status, 403);
    });
    await t.test("rascunhos e capas ficam fora da vitrine até a publicação", async () => {
      assert.equal((await website.POST(request("site", { ...gallery, image: png }))).status, 200);
      assert.equal((await (await website.GET(publicRequest())).json()).entries.length, 0);
      let admin = await (await website.GET(request("site"))).json();
      const saved = admin.entries.find((e) => e.id === gallery.id);
      assert.ok(saved.coverAssetId);
      const imagePath = `site/imagem?id=${saved.coverAssetId}`;
      assert.equal((await website.imageGET(publicRequest(imagePath))).status, 404);
      assert.equal((await website.imageGET(request(imagePath))).status, 200);
      assert.equal(
        (
          await website.POST(
            request("site", {
              ...gallery,
              version: 1,
              coverAssetId: saved.coverAssetId,
              published: true,
            }),
          )
        ).status,
        200,
      );
      const published = await (await website.GET(publicRequest())).json();
      assert.equal(published.entries.length, 1);
      assert.equal(published.entries[0].platform, "Fotop");
      assert.ok(published.entries[0].coverUrl.startsWith("/api/site/imagem?id="));
      assert.equal(
        (await website.imageGET(publicRequest(imagePath))).headers.get("content-type"),
        "image/png",
      );
      assert.equal((await website.POST(request("site", { ...gallery, version: 1 }))).status, 409);
      assert.equal(
        (
          await website.POST(
            request("site", { ...gallery, version: 2, coverAssetId: saved.coverAssetId }),
          )
        ).status,
        200,
      );
      assert.equal((await website.imageGET(publicRequest(imagePath))).status, 404);
      assert.equal(
        (await website.POST(request("site", { action: "remove", id: gallery.id, version: 3 })))
          .status,
        200,
      );
      assert.equal((await (await website.GET(publicRequest())).json()).entries.length, 0);
    });
    await t.test("valida links, datas e imagens e protege versões da apresentação", async () => {
      for (const externalUrl of [
        "javascript:alert(1)",
        "http://127.0.0.1/",
        "https://user:pass@example.com/",
      ]) {
        assert.equal(
          (await website.POST(request("site", { ...gallery, externalUrl }))).status,
          400,
        );
      }
      assert.equal(
        (await website.POST(request("site", { ...gallery, eventDate: "2026-02-30" }))).status,
        400,
      );
      assert.equal(
        (
          await website.POST(
            request("site", { ...gallery, image: "data:image/png;base64,SGVsbG8=" }),
          )
        ).status,
        400,
      );
      assert.equal(
        (
          await website.POST(
            request("site", { action: "settings", version: 0, settings: defaultSiteSettings }),
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await website.POST(
            request("site", { action: "settings", version: 0, settings: defaultSiteSettings }),
          )
        ).status,
        409,
      );
      const settings = { ...defaultSiteSettings, headline: "Um novo título." };
      assert.equal(
        (await website.POST(request("site", { action: "settings", version: 1, settings }))).status,
        200,
      );
      assert.equal(
        (await (await website.GET(publicRequest())).json()).settings.headline,
        settings.headline,
      );
    });
    await t.test(
      "conteúdo da prévia mantém arquivos privados e preserva a outra área",
      async () => {
        const upload = await website.POST(request("site", { action: "asset", image: png }));
        assert.equal(upload.status, 201);
        const { url } = await upload.json();
        assert.equal((await website.imageGET(request(url.replace("/api/", "")))).status, 200);
        assert.equal((await website.imageGET(publicRequest(url.replace("/api/", "")))).status, 404);
        const settings = {
          sportsBannerItems: JSON.stringify([
            { title: "Banner privado", description: "", imageUrl: url, url: "" },
          ]),
          sportsRegistrationUrl: "https://example.com/inscricoes",
          sportsArtworkUrl: "https://example.com/arte",
        };
        assert.equal(
          (await website.POST(request("site", { action: "settings", version: 2, settings })))
            .status,
          200,
        );
        assert.equal(
          (await website.POST(request("site", { action: "settings", version: 2, settings })))
            .status,
          409,
        );
        assert.equal(
          (
            await website.POST(
              request("site", {
                action: "settings",
                version: 3,
                settings: { studioTitle: "Studio atualizado" },
              }),
            )
          ).status,
          200,
        );
        const admin = await (await website.GET(request("site"))).json();
        assert.equal(admin.settings.sportsRegistrationUrl, settings.sportsRegistrationUrl);
        assert.equal(admin.settings.studioTitle, "Studio atualizado");
        const published = await (await website.GET(publicRequest())).json();
        assert.equal(published.settings.sportsBannerItems, "[]");
        assert.equal(published.settings.sportsRegistrationUrl, "");
        assert.equal(published.instagram, undefined);
        const missing = JSON.stringify([
          { title: "Inválido", imageUrl: "/api/site/imagem?id=" + randomUUID() },
        ]);
        assert.equal(
          (
            await website.POST(
              request("site", {
                action: "settings",
                version: 4,
                settings: { sportsBannerItems: missing },
              }),
            )
          ).status,
          400,
        );
        assert.equal(
          (
            await website.POST(
              request("site", {
                action: "settings",
                version: 4,
                settings: { sportsArtworkUrl: "javascript:alert(1)" },
              }),
            )
          ).status,
          400,
        );
        assert.equal(
          (await website.POST(request("site", { action: "asset", image: png }, false, ""))).status,
          401,
        );
      },
    );
    await t.test(
      "gestor salva 15 trabalhos e rejeita excesso sem alterar outras coleções",
      async () => {
        const row = {
          title: "Trabalho Alpha",
          description: "",
          imageUrl: "https://example.com/video.mp4",
          url: "",
        };
        const items = Array.from({ length: 15 }, () => row);
        const save = (key, rows, version) =>
          website.POST(
            request("site", {
              action: "settings",
              version,
              settings: { [key]: JSON.stringify(rows) },
            }),
          );
        assert.equal((await save("sportsWorkItems", items, 4)).status, 200);
        const stored = await (await website.GET(request("site"))).json();
        assert.equal(JSON.parse(stored.settings.sportsWorkItems).length, 15);
        assert.equal((await save("sportsWorkItems", [...items, row], 5)).status, 400);
        assert.equal((await save("sportsBannerItems", items, 5)).status, 400);
        assert.equal(
          (await (await website.GET(publicRequest())).json()).settings.sportsWorkItems,
          "[]",
        );
      },
    );
    await t.test(
      "calendário esportivo persiste eventos e destaques sem misturar a agenda interna",
      async () => {
        const row = {
          action: "calendar-save",
          id: randomUUID(),
          version: 0,
          title: "Corrida do site",
          eventDate: shift(1),
          modality: "Corrida de rua",
          gatheringTime: "05:30",
          startTime: "06:00",
          location: "Praia do Caripi",
          city: "Barcarena / PA",
          distances: "5 km e 10 km",
          whatsapp: "5591999998888",
          coverAssetId: null,
          coverRemoteUrl: "",
          published: true,
        };
        const post = (input) => website.POST(request("site", input));
        assert.equal((await website.POST(request("site", row, false, ""))).status, 401);
        assert.equal((await website.POST(publicRequest("site", row))).status, 404);
        const cross = request("site", row);
        cross.headers.set("origin", "https://invalid.example");
        assert.equal((await website.POST(cross)).status, 403);
        for (const invalid of [
          { eventDate: "2026-02-30" },
          { startTime: "25:00" },
          { gatheringTime: "5:30" },
          { whatsapp: "123" },
          { coverRemoteUrl: "http://localhost/x.jpg" },
          { coverAssetId: randomUUID() },
          { modality: "" },
        ])
          assert.equal((await post({ ...row, ...invalid })).status, 400);
        const rows = Array.from({ length: 5 }, (_, i) => ({
          ...row,
          id: randomUUID(),
          title: "Prova " + i,
          eventDate: shift(i + 1),
        }));
        for (const input of rows) assert.equal((await post(input)).status, 200);
        assert.equal((await post(rows[0])).status, 409);
        let admin = await (await website.GET(request("site"))).json();
        assert.equal(admin.calendarEvents.length, 5);
        assert.equal(admin.entries.length, 0);
        assert.equal((await (await website.GET(publicRequest())).json()).calendarEvents, undefined);
        const highlights = await Promise.all(
          rows.map((e) =>
            post({ action: "calendar-feature", id: e.id, version: 1, featured: true }),
          ),
        );
        assert.equal(highlights.filter((r) => r.status === 200).length, 4);
        assert.equal(highlights.filter((r) => r.status === 400).length, 1);
        admin = await (await website.GET(request("site"))).json();
        const selected = admin.calendarEvents.find((e) => e.featured);
        assert.equal(
          (await post({ ...selected, action: "calendar-save", published: false })).status,
          200,
        );
        admin = await (await website.GET(request("site"))).json();
        const draft = admin.calendarEvents.find((e) => e.id === selected.id);
        assert.equal(draft.featured, false);
        assert.equal(
          (
            await post({
              action: "calendar-feature",
              id: draft.id,
              version: draft.version,
              featured: true,
            })
          ).status,
          400,
        );
        const entry = admin.calendarEvents.find((e) => e.published);
        assert.equal(
          (
            await post({
              action: "calendar-artwork",
              id: entry.id,
              version: entry.version,
              artworkEnabled: true,
              storyAssetId: null,
              feedAssetId: null,
            })
          ).status,
          200,
        );
        assert.equal(
          (
            await post({
              action: "calendar-artwork",
              id: entry.id,
              version: entry.version + 1,
              artworkEnabled: true,
              storyAssetId: randomUUID(),
              feedAssetId: null,
            })
          ).status,
          400,
        );
        const pngUpload = await website.POST(request("site", { action: "asset", image: png }));
        const pngAsset = (await pngUpload.json()).url.split("=")[1];
        assert.equal(
          (
            await post({
              action: "calendar-artwork",
              id: entry.id,
              version: entry.version + 1,
              artworkEnabled: true,
              storyAssetId: pngAsset,
              feedAssetId: null,
            })
          ).status,
          400,
        );
        assert.equal(
          (await website.imageGET(publicRequest("site/imagem?id=" + pngAsset))).status,
          404,
        );
        // Uma mídia de prévia só fica pública dentro do ambiente de testes explicitamente habilitado.
        const originalConfiguration = (
          await client.query("SELECT content FROM site_configuration WHERE id='main'")
        ).rows[0].content;
        const previousEnvironment = {
          APP_ENV: process.env.APP_ENV,
          SITE_PREVIEW_ENABLED: process.env.SITE_PREVIEW_ENABLED,
        };
        await client.query("UPDATE site_configuration SET content=$1 WHERE id='main'", [
          JSON.stringify({
            ...originalConfiguration,
            sportsBannerItems: JSON.stringify([
              {
                title: "Teste",
                description: "",
                url: "",
                imageUrl: `/api/site/imagem?id=${pngAsset}`,
              },
            ]),
          }),
        ]);
        try {
          process.env.APP_ENV = "development";
          process.env.SITE_PREVIEW_ENABLED = "true";
          assert.equal(
            (await website.imageGET(publicRequest("site/imagem?id=" + pngAsset))).status,
            200,
          );
          process.env.APP_ENV = "production";
          assert.equal(
            (await website.imageGET(publicRequest("site/imagem?id=" + pngAsset))).status,
            404,
          );
        } finally {
          await client.query("UPDATE site_configuration SET content=$1 WHERE id='main'", [
            JSON.stringify(originalConfiguration),
          ]);
          for (const [key, value] of Object.entries(previousEnvironment)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
          }
        }
        const frameUpload = await website.POST(
          request("site", { action: "asset", image: transparentPng(1080, 1920) }),
        );
        const frameId = (await frameUpload.json()).url.split("=")[1];
        assert.equal(
          (
            await post({
              action: "calendar-artwork",
              id: entry.id,
              version: entry.version + 1,
              artworkEnabled: true,
              storyAssetId: frameId,
              feedAssetId: null,
            })
          ).status,
          200,
        );
        const artworkData = await (await website.GET(request("site"))).json();
        assert.equal(
          artworkData.calendarEvents.find((e) => e.id === entry.id).storyUrl,
          "/api/site/imagem?id=" + frameId,
        );
        assert.equal(
          (await website.imageGET(publicRequest("site/imagem?id=" + frameId))).status,
          404,
        );
        assert.equal(
          (
            await post({
              ...entry,
              action: "calendar-save",
              version: entry.version + 2,
              eventDate: shift(-1),
            })
          ).status,
          200,
        );
        const past = await (await website.GET(request("site"))).json();
        const old = past.calendarEvents.find((e) => e.id === entry.id);
        assert.equal(old.featured, false);
        assert.equal(old.artworkEnabled, true);
        assert.equal(
          (
            await post({
              action: "calendar-feature",
              id: old.id,
              version: old.version,
              featured: true,
            })
          ).status,
          400,
        );
        assert.equal(
          (await post({ action: "calendar-remove", id: old.id, version: 1 })).status,
          409,
        );
        assert.equal(
          (await post({ action: "calendar-remove", id: old.id, version: old.version })).status,
          200,
        );
        assert.equal((await (await website.GET(request("site"))).json()).calendarEvents.length, 4);
      },
    );
    await t.test(
      "calendário preserva opcionais, fecha e reabre inscrições, mantém histórico e baixa cartaz",
      async () => {
        const poster = await import("../dist/modules/site/calendar/calendar-poster.routes.js");
        const upload = await website.POST(request("site", { action: "asset", image: png }));
        const assetId = (await upload.json()).url.split("=")[1];
        let row = {
          action: "calendar-save",
          id: randomUUID(),
          version: 0,
          title: "Corrida da família",
          eventDate: current,
          gatheringTime: "",
          startTime: "23:00",
          location: "Orla",
          city: "Barcarena",
          modality: "Corrida",
          distances: "5 km",
          whatsapp: "",
          coverAssetId: assetId,
          coverRemoteUrl: "",
          published: true,
          registrationStatus: "soon",
          kitPriceCents: null,
          organizer: "",
        };
        const post = (input) => website.POST(request("site", input));
        for (const invalid of [
          { kitPriceCents: -1 },
          { kitPriceCents: 1.5 },
          { kitPriceCents: "100" },
          { organizer: "x".repeat(141) },
          { registrationStatus: "other" },
          { registrationStatus: "open" },
          { whatsapp: "123" },
        ])
          assert.equal((await post({ ...row, ...invalid })).status, 400);
        assert.equal((await post(row)).status, 200);
        const saved = async () =>
          (await (await website.GET(request("site"))).json()).calendarEvents.find(
            (e) => e.id === row.id,
          );
        let event = await saved();
        assert.equal(event.kitPriceCents, null);
        assert.equal(event.organizer, "");
        assert.equal(event.registrationStatus, "soon");
        assert.equal(
          (
            await post({
              action: "calendar-artwork",
              id: row.id,
              version: 1,
              artworkEnabled: true,
              storyAssetId: null,
              feedAssetId: null,
            })
          ).status,
          200,
        );
        row = {
          ...row,
          version: 2,
          registrationStatus: "closed",
          organizer: "Equipe Corrida",
          kitPriceCents: 0,
        };
        assert.equal((await post(row)).status, 200);
        event = await saved();
        assert.equal(event.artworkEnabled, true);
        // Um formulário antigo não apaga os campos novos ao salvar.
        const legacy = { ...row, version: 3 };
        delete legacy.organizer;
        delete legacy.kitPriceCents;
        delete legacy.registrationStatus;
        assert.equal((await post(legacy)).status, 200);
        event = await saved();
        assert.equal(event.organizer, "Equipe Corrida");
        assert.equal(event.kitPriceCents, 0);
        assert.equal(event.registrationStatus, "closed");
        assert.equal((await post({ ...row, version: 4, registrationStatus: "open" })).status, 400);
        row = {
          ...row,
          version: 4,
          registrationStatus: "open",
          whatsapp: "5591999998888",
          kitPriceCents: 12990,
        };
        assert.equal((await post(row)).status, 200);
        event = await saved();
        assert.equal(event.registrationStatus, "open");
        assert.equal(event.kitPriceCents, 12990);
        assert.equal(event.artworkEnabled, true);
        const path = "site/cartaz?id=" + row.id;
        let download = await poster.GET(request(path));
        assert.equal(download.status, 200);
        assert.equal(download.headers.get("content-type"), "image/png");
        assert.match(
          download.headers.get("content-disposition"),
          /attachment; filename="cartaz-Corrida-da-familia.png"/,
        );
        assert.deepEqual(
          Buffer.from(await download.arrayBuffer()),
          Buffer.from(png.split(",")[1], "base64"),
        );
        assert.equal((await poster.GET(request(path, undefined, false, ""))).status, 404);
        assert.equal((await poster.GET(publicRequest(path))).status, 404);
        const previous = {
          APP_ENV: process.env.APP_ENV,
          SITE_PREVIEW_ENABLED: process.env.SITE_PREVIEW_ENABLED,
        };
        try {
          process.env.APP_ENV = "development";
          process.env.SITE_PREVIEW_ENABLED = "true";
          assert.equal((await poster.GET(publicRequest(path))).status, 200);
          let publicData = await (await website.GET(publicRequest())).json();
          assert.equal(publicData.calendarEvents.find((e) => e.id === row.id).artworkEnabled, true);
          await client.query("UPDATE site_calendar_events SET published=false WHERE id=$1", [
            row.id,
          ]);
          assert.equal((await poster.GET(publicRequest(path))).status, 404);
          await client.query(
            "UPDATE site_calendar_events SET published=true,event_date=$2 WHERE id=$1",
            [row.id, shift(-1)],
          );
          publicData = await (await website.GET(publicRequest())).json();
          assert.equal(
            publicData.calendarEvents.some((e) => e.id === row.id),
            false,
          );
          assert.ok(await saved());
          assert.equal((await saved()).artworkEnabled, true);
          assert.equal((await poster.GET(publicRequest(path))).status, 404);
          assert.equal((await poster.GET(request(path))).status, 200);
        } finally {
          for (const [key, value] of Object.entries(previous)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
          }
          await client.query("DELETE FROM site_calendar_events WHERE id=$1", [row.id]);
        }
      },
    );
    await t.test(
      "publicação do Esporte libera só eventos publicados e suas mídias e permite voltar à construção",
      async () => {
        const poster = await import("../dist/modules/site/calendar/calendar-poster.routes.js");
        const original = (
          await client.query("SELECT content,version FROM site_configuration WHERE id='main'")
        ).rows[0];
        const previous = {
          APP_ENV: process.env.APP_ENV,
          SITE_PREVIEW_ENABLED: process.env.SITE_PREVIEW_ENABLED,
        };
        const ids = [],
          assets = [];
        try {
          process.env.APP_ENV = "production";
          process.env.SITE_PREVIEW_ENABLED = "false";
          for (const published of [true, false]) {
            const uploaded = await website.POST(
              request("site", { action: "asset", image: transparentPng(1080, 1920) }),
            );
            const asset = (await uploaded.json()).url.split("=")[1];
            assets.push(asset);
            const id = randomUUID();
            ids.push(id);
            assert.equal(
              (
                await website.POST(
                  request("site", {
                    action: "calendar-save",
                    id,
                    version: 0,
                    title: "Publicação de teste",
                    eventDate: shift(1),
                    gatheringTime: "",
                    startTime: "19:30",
                    location: "Caripi",
                    city: "Barcarena",
                    modality: "Corrida",
                    distances: "3 km",
                    whatsapp: "",
                    registrationStatus: "closed",
                    kitPriceCents: 4500,
                    organizer: "Organizador",
                    coverAssetId: asset,
                    coverRemoteUrl: "",
                    published,
                  }),
                )
              ).status,
              200,
            );
            assert.equal(
              (
                await website.POST(
                  request("site", {
                    action: "calendar-artwork",
                    id,
                    version: 1,
                    artworkEnabled: true,
                    storyAssetId: asset,
                    feedAssetId: null,
                  }),
                )
              ).status,
              200,
            );
          }
          let admin = await (await website.GET(request("site"))).json();
          const savePublication = async (value) => {
            const response = await website.POST(
              request("site", {
                action: "settings",
                version: admin.version,
                settings: { ...admin.settings, sportsPublished: value },
              }),
            );
            if (response.ok) admin = await (await website.GET(request("site"))).json();
            return response;
          };
          assert.equal((await savePublication("yes")).status, 400);
          assert.equal((await savePublication("false")).status, 200);
          assert.equal(
            (await (await website.GET(publicRequest())).json()).calendarEvents,
            undefined,
          );
          assert.equal(
            (await website.imageGET(publicRequest("site/imagem?id=" + assets[0]))).status,
            404,
          );
          assert.equal((await savePublication("true")).status, 200);
          const data = await (await website.GET(publicRequest())).json();
          assert.equal(data.settings.sportsPublished, "true");
          assert.ok(
            data.calendarEvents.some(
              (e) => e.id === ids[0] && e.artworkEnabled && e.registrationStatus === "closed",
            ),
          );
          assert.equal(
            data.calendarEvents.some((e) => e.id === ids[1]),
            false,
          );
          assert.equal(
            (await website.imageGET(publicRequest("site/imagem?id=" + assets[0]))).status,
            200,
          );
          assert.equal(
            (await website.imageGET(publicRequest("site/imagem?id=" + assets[1]))).status,
            404,
          );
          assert.equal((await poster.GET(publicRequest("site/cartaz?id=" + ids[0]))).status, 200);
          assert.equal((await poster.GET(publicRequest("site/cartaz?id=" + ids[1]))).status, 404);
          assert.equal((await savePublication("false")).status, 200);
          assert.equal(
            (await (await website.GET(publicRequest())).json()).calendarEvents,
            undefined,
          );
          assert.equal(
            (await website.imageGET(publicRequest("site/imagem?id=" + assets[0]))).status,
            404,
          );
          assert.equal((await poster.GET(publicRequest("site/cartaz?id=" + ids[0]))).status, 404);
          const retained = await client.query(
            "SELECT count(*)::int AS n FROM site_calendar_events WHERE id=ANY($1::uuid[])",
            [ids],
          );
          assert.equal(retained.rows[0].n, 2);
        } finally {
          await client.query(
            "UPDATE site_configuration SET content=$1,version=$2 WHERE id='main'",
            [JSON.stringify(original.content), original.version],
          );
          await client.query("DELETE FROM site_calendar_events WHERE id=ANY($1::uuid[])", [ids]);
          await client.query("DELETE FROM site_assets WHERE id=ANY($1::uuid[])", [assets]);
          for (const [key, value] of Object.entries(previous)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
          }
        }
      },
    );
    await t.test("importador só consulta plataformas permitidas e extrai metadados", () => {
      assert.equal(permittedPreviewUrl("https://example.com/"), null);
      assert.equal(permittedPreviewUrl("https://banlek.com.evil.example/"), null);
      assert.ok(permittedPreviewUrl("https://alphaset.fotop.com/"));
      for (const ip of [
        "127.0.0.1",
        "10.1.2.3",
        "192.168.0.1",
        "169.254.169.254",
        "::1",
        "::ffff:127.0.0.1",
        "fd00::1",
      ])
        assert.equal(publicAddress(ip), false);
      assert.equal(publicAddress("8.8.8.8"), true);
      const metadata = metadataFromHtml(
        `<meta property="og:title" content="Corrida &amp; Vida"><meta content="/capa.jpg" property="og:image">`,
        "https://alphaset.fotop.com/evento",
      );
      assert.deepEqual(metadata, {
        title: "Corrida & Vida",
        coverUrl: "https://alphaset.fotop.com/capa.jpg",
        platform: "Fotop",
      });
    });
    process.env.MFA_ENCRYPTION_KEY = "c".repeat(64);
    const sessionApi = await import("../dist/modules/auth/session.routes.js");
    const photoApi = await import("../dist/modules/photographers/photographers.routes.js");
    const { newTeamInvite, acceptTeamInvite } =
      await import("../dist/modules/photographers/invitations.service.js");
    const { activeAdminSession, hashToken } = await import("../dist/shared/auth/admin-session.js");
    const { rateLimit } = await import("../dist/shared/security/security.service.js");
    const { base32, totpCode } = await import("../dist/shared/auth/mfa.js");
    const { serviceAuthorization } = await import("../dist/shared/auth/service-authorization.js");
    const cookiesOf = (response) =>
      response.headers
        .getSetCookie()
        .filter((value) => !value.includes("Max-Age=0"))
        .map((value) => value.split(";")[0])
        .join("; ");
    await t.test("credencial pública só autoriza leitura das rotas de publicação", () => {
      const auth = serviceAuthorization("a".repeat(64), "b".repeat(64));
      for (const path of [
        "/api/site",
        "/api/site/imagem?id=" + randomUUID(),
        "/api/site/cartaz?id=" + randomUUID(),
      ])
        assert.equal(
          auth(
            new Request("https://api.test" + path, {
              headers: { authorization: "Bearer " + "b".repeat(64) },
            }),
          ),
          "public",
        );
      for (const [path, method] of [
        ["/api/agenda", "GET"],
        ["/api/usuarios", "GET"],
        ["/api/site", "POST"],
        ["/api/seguranca", "GET"],
        ["/api/monitoramento", "GET"],
      ])
        assert.equal(
          auth(
            new Request("https://api.test" + path, {
              method,
              headers: { authorization: "Bearer " + "b".repeat(64) },
            }),
          ),
          null,
        );
      assert.throws(() => serviceAuthorization("a".repeat(64), "a".repeat(64)));
      assert.equal(
        auth(
          new Request("https://api.test/api/agenda", {
            headers: { authorization: "Bearer " + "a".repeat(64) },
          }),
        ),
        "internal",
      );
    });
    await t.test(
      "cadastro sem convite é rejeitado e convites são individuais e de uso único",
      async () => {
        const email = "seguranca@example.test",
          input = {
            action: "cadastro",
            name: "Segurança Teste",
            email,
            password: "Senha-sintetica-2026!",
          };
        assert.equal((await photoApi.POST(request("fotografos", input, true, ""))).status, 403);
        const invite = await newTeamInvite(email, true);
        const accepted = new Response();
        assert.equal(
          await acceptTeamInvite(
            request("fotografos", null, true, ""),
            accepted,
            new URL(process.env.AGENDA_URL),
            invite.token,
          ),
          true,
        );
        const cookie = cookiesOf(accepted);
        assert.equal(
          (
            await photoApi.POST(
              request("fotografos", { ...input, email: "outra@example.test" }, true, cookie),
            )
          ).status,
          403,
        );
        const results = await Promise.all([
          photoApi.POST(request("fotografos", input, true, cookie)),
          photoApi.POST(request("fotografos", input, true, cookie)),
        ]);
        assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
        assert.equal((await photoApi.POST(request("fotografos", input, true, cookie))).status, 403);
        const [account] = (
          await client.query("SELECT only_selected_events FROM photographers WHERE email=$1", [
            email,
          ])
        ).rows;
        assert.equal(account.only_selected_events, true);
        const expired = await newTeamInvite("expirado@example.test", false);
        await client.query(
          "UPDATE registration_invites SET expires_at=now()-interval '1 second' WHERE token_hash=$1",
          [hashToken(expired.token)],
        );
        assert.equal(
          await acceptTeamInvite(
            request("fotografos", null, true, ""),
            new Response(),
            new URL(process.env.AGENDA_URL),
            expired.token,
          ),
          false,
        );
      },
    );
    await t.test(
      "limite de tentativas é compartilhado e atômico entre chamadas concorrentes",
      async () => {
        const identity = randomUUID();
        const results = await Promise.all(
          Array.from({ length: 12 }, () => rateLimit("test", identity, 8, 900)),
        );
        assert.equal(results.filter(Boolean).length, 8);
        for (let i = 0; i < 8; i++)
          assert.equal(
            (
              await sessionApi.POST(
                request(
                  "sessao",
                  { username: "inexistente-seguranca", password: "Senha-errada-2026!" },
                  false,
                  "",
                ),
              )
            ).status,
            401,
          );
        assert.equal(
          (
            await sessionApi.POST(
              request(
                "sessao",
                { username: "inexistente-seguranca", password: "Senha-errada-2026!" },
                false,
                "",
              ),
            )
          ).status,
          429,
        );
      },
    );
    await t.test("sair revoga o cookie no servidor e sessões ociosas expiram", async () => {
      const cookie =
        "alpha_set_admin=" + (await newAdminSession({ role: "master", subject: "master" }));
      assert.equal(
        (await sessionApi.POST(request("sessao", { action: "sair" }, false, cookie))).status,
        200,
      );
      assert.equal(
        (await (await sessionApi.GET(request("sessao", null, false, cookie))).json()).signedIn,
        false,
      );
      const token = await newAdminSession({ role: "master", subject: "master" });
      await client.query(
        "UPDATE dashboard_sessions SET last_seen_at=now()-interval '31 minutes' WHERE token_hash=$1",
        [hashToken(token)],
      );
      assert.equal(await activeAdminSession(token), null);
      assert.equal(await activeAdminSession("2.master.master.9999999999.old.signature"), null);
    });
    await t.test(
      "permissões de módulos são aplicadas no servidor e alterações têm efeito imediato",
      async () => {
        const id = randomUUID();
        await client.query(
          "INSERT INTO dashboard_users(id,username_key,password_salt,password_hash) VALUES($1,'seguranca_operador','00','00')",
          [id],
        );
        const cookie =
          "alpha_set_admin=" +
          (await newAdminSession({ role: "operator", subject: id, version: 1 }));
        assert.equal((await website.GET(request("site", null, false, cookie))).status, 401);
        assert.equal(
          (
            await users.POST(
              request(
                "usuarios",
                { action: "permissions", id, permissions: ["site"] },
                false,
                cookie,
              ),
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await users.POST(
              request("usuarios", { action: "permissions", id, permissions: ["site"] }),
            )
          ).status,
          200,
        );
        assert.equal((await website.GET(request("site", null, false, cookie))).status, 200);
        assert.equal((await agenda.GET(request("agenda", null, false, cookie))).status, 401);
        assert.equal(
          (
            await users.POST(
              request("usuarios", {
                action: "permissions",
                id,
                permissions: ["modulo-inexistente"],
              }),
            )
          ).status,
          400,
        );
      },
    );
    await t.test(
      "TOTP corresponde ao vetor RFC 6238 e o login exige vincular o autenticador",
      async () => {
        const secret = base32(Buffer.from("12345678901234567890"));
        assert.equal(secret, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
        assert.equal(totpCode(secret, 1), "287082");
        const start = await sessionApi.POST(
          request(
            "sessao",
            { username: "AlphaSetStudio", password: process.env.ADMIN_PASSWORD },
            false,
            "",
          ),
        );
        assert.equal(start.status, 428);
        assert.ok(!cookiesOf(start).includes("alpha_set_admin="));
        const { secondFactor } = await start.json();
        assert.equal(secondFactor.stage, "enroll");
        assert.equal(secondFactor.recoveryCodes.length, 8);
        const challengeCookie = cookiesOf(start),
          code = totpCode(secondFactor.secret, Math.floor(Date.now() / 30000));
        const result = await sessionApi.POST(
          request("sessao", { action: "verify-mfa", code }, false, challengeCookie),
        );
        assert.equal(result.status, 200);
        const cookie = cookiesOf(result);
        assert.equal(
          (await (await sessionApi.GET(request("sessao", null, false, cookie))).json()).signedIn,
          true,
        );
        assert.equal(
          (
            await sessionApi.POST(
              request("sessao", { action: "verify-mfa", code }, false, challengeCookie),
            )
          ).status,
          401,
        );
        const [factor] = (await client.query("SELECT * FROM admin_factors WHERE subject='master'"))
          .rows;
        assert.ok(!factor.secret_ciphertext.includes(secondFactor.secret));
        assert.ok(!JSON.stringify(factor).includes(secondFactor.recoveryCodes[0]));
        const again = await sessionApi.POST(
          request(
            "sessao",
            { username: "AlphaSetStudio", password: process.env.ADMIN_PASSWORD },
            false,
            "",
          ),
        );
        assert.deepEqual((await again.json()).secondFactor, { stage: "verify" });
        const verifyCookie = cookiesOf(again);
        assert.equal(
          (
            await sessionApi.POST(
              request("sessao", { action: "verify-mfa", code }, false, verifyCookie),
            )
          ).status,
          401,
        );
        assert.equal(
          (
            await sessionApi.POST(
              request(
                "sessao",
                { action: "verify-mfa", code: secondFactor.recoveryCodes[0] },
                false,
                verifyCookie,
              ),
            )
          ).status,
          200,
        );
        const third = await sessionApi.POST(
          request(
            "sessao",
            { username: "AlphaSetStudio", password: process.env.ADMIN_PASSWORD },
            false,
            "",
          ),
        );
        assert.equal(
          (
            await sessionApi.POST(
              request(
                "sessao",
                { action: "verify-mfa", code: secondFactor.recoveryCodes[0] },
                false,
                cookiesOf(third),
              ),
            )
          ).status,
          401,
        );
        await client.query(
          "UPDATE admin_challenges SET expires_at=now()-interval '1 second' WHERE subject='master'",
        );
        assert.equal(
          (
            await sessionApi.POST(
              request(
                "sessao",
                { action: "verify-mfa", code: secondFactor.recoveryCodes[1] },
                false,
                cookiesOf(third),
              ),
            )
          ).status,
          401,
        );
        const audit = (await client.query("SELECT * FROM security_audit")).rows;
        assert.ok(audit.some((row) => row.action === "mfa.enrolled"));
        assert.ok(!JSON.stringify(audit).includes(secondFactor.secret));
      },
    );
    await t.test(
      "administração completa concede todas as áreas e a revogação afeta sessões existentes",
      async () => {
        const security = await import("../dist/modules/security/security.routes.js");
        const id = randomUUID();
        await client.query(
          "INSERT INTO dashboard_users(id,username_key,password_salt,password_hash) VALUES($1,'admin_delegado_teste','00','00')",
          [id],
        );
        const token = await newAdminSession({ role: "operator", subject: id, version: 1 });
        const cookie = "alpha_set_admin=" + token;
        assert.equal((await security.GET(request("seguranca", null, false, cookie))).status, 403);
        assert.equal(
          (
            await users.POST(
              request(
                "usuarios",
                { username: "escalacao_negada", password: randomUUID(), fullAdmin: true },
                false,
                cookie,
              ),
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await users.POST(
              request("usuarios", { action: "permissions", id, permissions: ["admin"] }),
            )
          ).status,
          200,
        );
        assert.deepEqual((await activeAdminSession(token)).permissions, [
          "agenda",
          "clients",
          "site",
          "admin",
        ]);
        assert.equal((await security.GET(request("seguranca", null, false, cookie))).status, 200);
        const accounts = await (await users.GET(request("usuarios", null, false, cookie))).json();
        assert.ok(accounts.users.some((account) => account.id === id));
        assert.equal((await website.GET(request("site", null, false, cookie))).status, 200);
        assert.equal((await agenda.GET(request("agenda", null, false, cookie))).status, 200);
        assert.equal(
          (
            await users.POST(
              request(
                "usuarios",
                { action: "permissions", id, permissions: ["clients"] },
                false,
                cookie,
              ),
            )
          ).status,
          200,
        );
        assert.deepEqual((await activeAdminSession(token)).permissions, ["clients"]);
        assert.equal((await security.GET(request("seguranca", null, false, cookie))).status, 403);
        assert.equal(
          (
            await users.POST(
              request(
                "usuarios",
                { username: "escalacao_revogada", password: randomUUID(), fullAdmin: true },
                false,
                cookie,
              ),
            )
          ).status,
          403,
        );
      },
    );
    await t.test(
      "uma conta administrativa nova usa senha e autenticador próprios, preservando a conta master",
      async () => {
        const password = randomUUID();
        const [masterBefore] = (
          await client.query("SELECT * FROM admin_factors WHERE subject='master'")
        ).rows;
        assert.equal(
          (
            await users.POST(
              request("usuarios", { username: "admin_independente", password, fullAdmin: "true" }),
            )
          ).status,
          400,
        );
        assert.equal(
          (
            await users.POST(
              request("usuarios", { username: "admin_independente", password, fullAdmin: true }),
            )
          ).status,
          201,
        );
        const [account] = (
          await client.query(
            "SELECT * FROM dashboard_users WHERE username_key='admin_independente'",
          )
        ).rows;
        assert.deepEqual(account.permissions, ["agenda", "clients", "site", "admin"]);
        assert.notEqual(account.password_hash, password);
        assert.equal(
          (await client.query("SELECT * FROM admin_factors WHERE subject=$1", [account.id]))
            .rowCount,
          0,
        );
        const start = await sessionApi.POST(
          request("sessao", { username: "Admin_Independente", password }, false, ""),
        );
        assert.equal(start.status, 428);
        const factor = (await start.json()).secondFactor;
        assert.equal(factor.stage, "enroll");
        assert.match(factor.otpauth, /admin_independente/);
        const code = totpCode(factor.secret, Math.floor(Date.now() / 30000));
        const login = await sessionApi.POST(
          request("sessao", { action: "verify-mfa", code }, false, cookiesOf(start)),
        );
        assert.equal(login.status, 200);
        const cookie = cookiesOf(login);
        const session = await (await sessionApi.GET(request("sessao", null, false, cookie))).json();
        assert.equal(session.signedIn, true);
        assert.ok(session.permissions.includes("admin"));
        assert.equal((await users.GET(request("usuarios", null, false, cookie))).status, 200);
        assert.equal(
          (await client.query("SELECT * FROM admin_factors WHERE subject=$1", [account.id]))
            .rowCount,
          1,
        );
        assert.deepEqual(
          (await client.query("SELECT * FROM admin_factors WHERE subject='master'")).rows[0],
          masterBefore,
        );
        const nextPassword = randomUUID();
        assert.equal(
          (
            await users.POST(
              request(
                "usuarios",
                { username: "admin_criado_por_admin", password: nextPassword, fullAdmin: true },
                false,
                cookie,
              ),
            )
          ).status,
          201,
        );
        assert.equal(
          (
            await users.POST(
              request(
                "usuarios",
                { username: "operador_comum_novo", password: randomUUID() },
                false,
                cookie,
              ),
            )
          ).status,
          201,
        );
        const [ordinary] = (
          await client.query(
            "SELECT permissions FROM dashboard_users WHERE username_key='operador_comum_novo'",
          )
        ).rows;
        assert.deepEqual(ordinary.permissions, ["agenda", "clients"]);
      },
    );
    await t.test(
      "catálogo valida o lote e preserva duplicados mesmo em importações concorrentes",
      async () => {
        const post = (input) => website.POST(request("site", input));
        const row = {
          title: "HYROX catálogo",
          eventDate: shift(-1),
          city: "Barcarena",
          category: "Hyrox",
          externalUrl: "https://esporte.alphasetstudio.com.br/album/2de664-teste",
          coverUrl: "",
          availability: "pending",
          availableAt: shift(1) + "T12:00:00.000Z",
        };
        const input = { action: "catalog-save", published: true, albums: [row] };
        assert.equal((await website.POST(request("site", input, false, ""))).status, 401);
        const cross = request("site", input);
        cross.headers.set("origin", "https://invalid.example");
        assert.equal((await website.POST(cross)).status, 403);
        assert.equal(
          (
            await post({
              ...input,
              albums: [
                row,
                {
                  ...row,
                  externalUrl: "https://banlek.com/album/invalid-test",
                  eventDate: "2026-02-30",
                },
              ],
            })
          ).status,
          400,
        );
        assert.equal(
          (await client.query("SELECT count(*) FROM site_entries WHERE title='HYROX catálogo'"))
            .rows[0].count,
          "0",
        );
        const results = await Promise.all([
          post(input),
          post({
            ...input,
            albums: [{ ...row, externalUrl: "https://banlek.com/album/2de664-other" }],
          }),
        ]);
        const saved = await Promise.all(results.map((r) => r.json()));
        assert.equal(
          saved.reduce((n, r) => n + r.imported, 0),
          1,
        );
        assert.equal(
          saved.reduce((n, r) => n + r.skipped, 0),
          1,
        );
        const [entry] = (
          await client.query("SELECT * FROM site_entries WHERE title='HYROX catálogo'")
        ).rows;
        assert.equal(entry.availability, "pending");
        assert.equal(entry.available_at.toISOString(), row.availableAt);
        assert.deepEqual(await (await post(input)).json(), { ok: true, imported: 0, skipped: 1 });
        assert.equal(
          (await post({ ...gallery, id: randomUUID(), version: 0, externalUrl: row.externalUrl }))
            .status,
          409,
        );
        await client.query("DELETE FROM site_entries WHERE id=$1", [entry.id]);
      },
    );
    await t.test(
      "lote publica mais de uma página, protege versões e mantém alterações independentes",
      async () => {
        const ids = Array.from({ length: 105 }, () => randomUUID()),
          studio = randomUUID();
        await client.query(
          "INSERT INTO site_entries(id,segment,title,event_date,city,category,external_url,published,availability,available_at) SELECT id::uuid,'sports','Álbum em lote','2026-12-27'::date,'Barcarena','Corrida','https://banlek.com/album/abc-lote',false,'pending','2027-01-01T12:00:00Z'::timestamptz FROM unnest($1::text[]) AS t(id)",
          [ids],
        );
        await client.query(
          "INSERT INTO site_entries(id,segment,title,event_date,external_url) VALUES($1,'studio','Studio preservado','2026-12-27','https://example.com/studio')",
          [studio],
        );
        const post = (input) => website.POST(request("site", input));
        const input = {
          action: "album-bulk-update",
          segment: "sports",
          entries: ids.map((id) => ({ id, version: 1 })),
          published: true,
          availability: "available",
        };
        assert.equal((await website.POST(request("site", input, false, ""))).status, 401);
        assert.equal((await website.POST(publicRequest("site", input))).status, 404);
        const cross = request("site", input);
        cross.headers.set("origin", "https://invalid.example");
        assert.equal((await website.POST(cross)).status, 403);
        for (const invalid of [
          { ...input, entries: [] },
          { ...input, entries: [input.entries[0], input.entries[0]] },
          { ...input, published: "true" },
          { ...input, availability: "yes" },
          { ...input, availability: ["available"] },
          { ...input, segment: "studio" },
          { ...input, entries: Array(1001).fill(input.entries[0]) },
          { action: input.action, segment: "sports", entries: input.entries },
        ])
          assert.equal((await post(invalid)).status, 400);
        assert.equal(
          (await post({ ...input, entries: [input.entries[0], { id: studio, version: 1 }] }))
            .status,
          409,
        );
        assert.equal(
          (
            await post({
              ...input,
              entries: [input.entries[0], { ...input.entries[1], version: 99 }],
            })
          ).status,
          409,
        );
        assert.equal(
          (
            await client.query(
              "SELECT count(*) FROM site_entries WHERE id=ANY($1::uuid[]) AND published=true",
              [ids],
            )
          ).rows[0].count,
          "0",
        );
        assert.equal(
          (
            await post({
              action: input.action,
              segment: "sports",
              entries: [input.entries[0]],
              published: true,
            })
          ).status,
          200,
        );
        const [first] = (await client.query("SELECT * FROM site_entries WHERE id=$1", [ids[0]]))
          .rows;
        assert.equal(first.availability, "pending");
        assert.equal(first.available_at.toISOString(), "2027-01-01T12:00:00.000Z");
        assert.equal((await post(input)).status, 409);
        const fresh = {
          ...input,
          entries: input.entries.map((row, i) => ({ ...row, version: i === 0 ? 2 : 1 })),
        };
        assert.deepEqual(await (await post(fresh)).json(), { ok: true, updated: 105 });
        const saved = (
          await client.query(
            "SELECT *,event_date::text AS event_day FROM site_entries WHERE id=ANY($1::uuid[])",
            [ids],
          )
        ).rows;
        assert.equal(saved.length, 105);
        assert.ok(
          saved.every(
            (row) => row.published && row.availability === "available" && row.available_at === null,
          ),
        );
        assert.ok(
          saved.every(
            (row) =>
              row.title === "Álbum em lote" &&
              row.event_day === "2026-12-27" &&
              row.city === "Barcarena",
          ),
        );
        const next = {
          ...input,
          published: false,
          availability: "unknown",
          entries: saved.map((row) => ({ id: row.id, version: row.version })),
        };
        const concurrent = await Promise.all([post(next), post(next)]);
        assert.deepEqual(concurrent.map((row) => row.status).sort(), [200, 409]);
        const [untouched] = (await client.query("SELECT * FROM site_entries WHERE id=$1", [studio]))
          .rows;
        assert.equal(untouched.version, 1);
        assert.equal(untouched.published, false);
        await client.query("DELETE FROM site_entries WHERE id=ANY($1::uuid[])", [[...ids, studio]]);
      },
    );
    await t.test(
      "vídeo enviado exige permissão, persiste e reproduz intervalos sem expor a prévia",
      async () => {
        const video = await import("../dist/modules/site/media/video.routes.js");
        const token = `alpha_set_admin=${await newAdminSession({ role: "master", subject: "master" })}`;
        const payload = Buffer.alloc(2_100_123, 0x61);
        payload.writeUInt32BE(24);
        payload.write("ftyp", 4);
        payload.write("isom", 8);
        const upload = (content = payload, patch = {}) => {
          const headers = new Headers(request("site", null, false, token).headers);
          headers.set("content-type", "video/mp4");
          for (const [key, value] of Object.entries(patch)) headers.set(key, value);
          return new Request("http://localhost:3001/api/site/video", {
            method: "POST",
            headers,
            body: content,
          });
        };
        assert.equal((await video.POST(upload(payload, { cookie: "" }))).status, 401);
        assert.equal(
          (await video.POST(upload(payload, { "x-alpha-set-host": "alphasetstudio.com.br" })))
            .status,
          404,
        );
        assert.equal(
          (await video.POST(upload(payload, { "x-alpha-set-host": "127.0.0.1:3000" }))).status,
          404,
        );
        assert.equal(
          (await video.POST(upload(payload, { origin: "https://invalid.example" }))).status,
          403,
        );
        assert.equal(
          (await video.POST(upload(payload, { "sec-fetch-site": "cross-site" }))).status,
          403,
        );
        assert.equal(
          (await video.POST(upload(payload, { "content-type": "text/html" }))).status,
          415,
        );
        assert.equal(
          (await video.POST(upload(payload, { "content-length": "100000001" }))).status,
          413,
        );
        assert.equal((await video.POST(upload(Buffer.alloc(40)))).status, 400);
        const saved = await video.POST(upload());
        assert.equal(saved.status, 201);
        const { url } = await saved.json(),
          id = new URL(url, "https://example.com").searchParams.get("id");
        const read = (range, cookie = token, host = "localhost:3000") => {
          const headers = new Headers({ "x-alpha-set-host": host, cookie });
          if (range !== undefined) headers.set("range", range);
          return video.GET(new Request("http://localhost:3001" + url, { headers }));
        };
        assert.equal((await read(undefined, "")).status, 404);
        assert.equal((await read(undefined, token, "127.0.0.1:3000")).status, 404);
        assert.equal((await read(undefined, "", "alphasetstudio.com.br")).status, 404);
        const full = await read();
        assert.equal(full.status, 200);
        assert.equal(full.headers.get("accept-ranges"), "bytes");
        assert.equal(full.headers.get("content-type"), "video/mp4");
        assert.equal(full.headers.get("content-length"), String(payload.length));
        assert.deepEqual(Buffer.from(await full.arrayBuffer()), payload);
        for (const [range, start, end] of [
          ["bytes=0-1", 0, 1],
          ["bytes=1048570-1048590", 1048570, 1048590],
          ["bytes=-10", payload.length - 10, payload.length - 1],
          ["bytes=2100100-", 2100100, payload.length - 1],
        ]) {
          const part = await read(range);
          assert.equal(part.status, 206);
          assert.equal(
            part.headers.get("content-range"),
            `bytes ${start}-${end}/${payload.length}`,
          );
          assert.deepEqual(Buffer.from(await part.arrayBuffer()), payload.subarray(start, end + 1));
        }
        const invalid = await read("bytes=9999999-");
        assert.equal(invalid.status, 416);
        assert.equal(invalid.headers.get("content-range"), `bytes */${payload.length}`);
        const before = (
          await client.query("SELECT content,version FROM site_configuration WHERE id='main'")
        ).rows[0];
        const item = { title: "Slow motion", description: "", imageUrl: url, url: "" };
        const settings = {
          ...before.content,
          sportsWorkItems: JSON.stringify([
            { ...item, title: "Foto", imageUrl: "/capa-corrida.jpg" },
            item,
          ]),
        };
        const save = (value) =>
          website.POST(
            request(
              "site",
              { action: "settings", version: before.version, settings: value },
              false,
              token,
            ),
          );
        assert.equal(
          (
            await save({
              ...settings,
              sportsWorkItems: JSON.stringify([
                { ...item, imageUrl: "/api/site/video?id=" + randomUUID() },
              ]),
            })
          ).status,
          400,
        );
        assert.equal(
          (
            await save({
              ...settings,
              sportsInstagramItems: JSON.stringify([
                { ...item, url: "https://www.instagram.com/p/test/" },
              ]),
            })
          ).status,
          400,
        );
        assert.equal((await save(settings)).status, 200);
        const preview = await (await website.GET(request("site", null, false, token))).json();
        assert.deepEqual(
          JSON.parse(preview.settings.sportsWorkItems).map((row) => row.imageUrl),
          ["/capa-corrida.jpg", url],
        );
        assert.equal((await read(undefined, "", "alphasetstudio.com.br")).status, 404);
        const auth = serviceAuthorization("a".repeat(64), "b".repeat(64));
        const publicRead = new Request("https://backend.example/api/site/video", {
          headers: { authorization: "Bearer " + "b".repeat(64) },
        });
        assert.equal(auth(publicRead), "public");
        assert.equal(auth(new Request(publicRead, { method: "POST", body: "test" })), null);
        assert.equal(
          (
            await website.POST(
              request(
                "site",
                { action: "settings", version: before.version + 1, settings: before.content },
                false,
                token,
              ),
            )
          ).status,
          200,
        );
        await client.query("DELETE FROM site_video_assets WHERE id=$1", [id]);
        assert.equal((await read()).status, 404);
      },
    );
  } finally {
    await closeDb?.();
    await client?.end();
    if (started) await postgres.stop();
    await rm(directory, { recursive: true, force: true });
  }
});
