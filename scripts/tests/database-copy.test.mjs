import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:net";
import EmbeddedPostgres from "../../backend/node_modules/embedded-postgres/dist/index.js";
import pg from "../../backend/node_modules/pg/lib/index.js";
import { copyDatabase, orderTables } from "../local/database-copy.mjs";
import { root } from "../local/config.mjs";

test("cópia ordena dependências e identifica ciclos", () => {
  assert.deepEqual(orderTables(["child", "parent"], [["child", "parent"]]), ["parent", "child"]);
  assert.throws(
    () =>
      orderTables(
        ["a", "b"],
        [
          ["a", "b"],
          ["b", "a"],
        ],
      ),
    /ciclo/,
  );
});
test(
  "cópia isolada preserva binários, mascara dados e recusa sobrescrita",
  { timeout: 60000 },
  async () => {
    const directory = await mkdtemp(join(tmpdir(), "gestor-copy-test-"));
    const reservation = createServer();
    await new Promise((resolvePromise, reject) => {
      reservation.once("error", reject);
      reservation.listen(0, "127.0.0.1", resolvePromise);
    });
    const port = reservation.address().port;
    await new Promise((resolvePromise) => reservation.close(resolvePromise));
    const postgres = new EmbeddedPostgres({
      databaseDir: join(directory, "data"),
      user: "gestor_copy_test",
      password: randomUUID(),
      port,
      persistent: false,
      authMethod: "trust",
      autoRehydrateSymlinks: true,
      postgresFlags: ["-h", "127.0.0.1"],
      onLog() {},
      onError() {},
    });
    const clients = [];
    let started = false;
    const connect = async (database) => {
      const client = new pg.Client({ host: "127.0.0.1", port, user: "gestor_copy_test", database });
      await client.connect();
      clients.push(client);
      return client;
    };
    try {
      await postgres.initialise();
      await postgres.start();
      started = true;
      const source = await connect("postgres");
      for (const database of ["masked", "complete", "rollback_test"])
        await source.query(`CREATE DATABASE ${database}`);
      await source.query("CREATE TABLE schema_migrations(name text PRIMARY KEY)");
      const migrations = resolve(root, "backend/db/migrations");
      for (const file of (await readdir(migrations))
        .filter((name) => /^\d+_[a-z0-9_]+\.sql$/.test(name))
        .sort()) {
        await source.query(await readFile(resolve(migrations, file), "utf8"));
        await source.query("INSERT INTO schema_migrations VALUES($1)", [file]);
      }
      const id = randomUUID(),
        asset = randomUUID(),
        bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 255, 13, 10, 92, 42, 0]);
      await source.query(
        "INSERT INTO clients(id,name,email,phone) VALUES($1,'Pessoa real','pessoa@private.example','5591999999999')",
        [id],
      );
      await source.query("INSERT INTO site_assets(id,mime,content) VALUES($1,'image/png',$2)", [
        asset,
        bytes,
      ]);
      const target = await connect("masked");
      await copyDatabase(source, target, { mask: true });
      const person = (await target.query("SELECT * FROM clients WHERE id=$1", [id])).rows[0];
      assert.match(person.name, /Cliente de teste/);
      assert.match(person.email, /@example.invalid$/);
      assert.equal(person.phone, "");
      assert.deepEqual(
        (await target.query("SELECT content FROM site_assets WHERE id=$1", [asset])).rows[0]
          .content,
        bytes,
      );
      assert.equal(
        (await source.query("SELECT name FROM clients WHERE id=$1", [id])).rows[0].name,
        "Pessoa real",
      );
      await assert.rejects(copyDatabase(source, target), /destino precisa estar vazio/);
      await assert.rejects(copyDatabase(source, source), /mesmo banco/);
      const complete = await connect("complete");
      await copyDatabase(source, complete);
      assert.equal(
        (await complete.query("SELECT name FROM clients WHERE id=$1", [id])).rows[0].name,
        "Pessoa real",
      );
      await source.query("CREATE TABLE future_table(id integer)");
      const empty = await connect("rollback_test");
      await assert.rejects(copyDatabase(source, empty), /tabelas da origem/);
      assert.equal(
        (await empty.query("SELECT count(*) FROM pg_tables WHERE schemaname='public'")).rows[0]
          .count,
        "0",
      );
    } finally {
      await Promise.allSettled(clients.map((client) => client.end()));
      if (started) await postgres.stop();
      await rm(directory, { recursive: true, force: true });
    }
  },
);
