import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { randomBytes } from "node:crypto";
import copy from "../../backend/node_modules/pg-copy-streams/index.js";
import { passwordCredentials } from "../../backend/src/shared/auth/passwords.ts";
import { root } from "./config.mjs";

const identifier = (value) => '"' + value.replaceAll('"', '""') + '"';
const qualified = (name) => `public.${identifier(name)}`;
const ephemeralTables = [
  "dashboard_sessions",
  "photographer_sessions",
  "registration_invites",
  "admin_factors",
  "admin_challenges",
  "auth_limits",
  "security_audit",
];
const tablesQuery =
  "SELECT tablename AS name FROM pg_tables WHERE schemaname='public' ORDER BY tablename";

export function orderTables(tables, dependencies) {
  const result = [],
    pending = new Set(tables);
  while (pending.size) {
    const ready = [...pending].filter(
      (name) =>
        !dependencies.some(
          ([child, parent]) => child === name && parent !== name && pending.has(parent),
        ),
    );
    if (!ready.length)
      throw new Error("O schema tem um ciclo de dependências que exige revisão antes da cópia.");
    for (const name of ready) {
      result.push(name);
      pending.delete(name);
    }
  }
  return result;
}
async function clusterIdentity(client) {
  const { rows } = await client.query(
    "SELECT system_identifier::text AS cluster, current_database() AS database FROM pg_control_system()",
  );
  return JSON.stringify(rows[0]);
}
async function maskPersonalData(client) {
  const sql = [
    "UPDATE clients SET name='Cliente de teste '||left(id::text,8), email='cliente.'||id::text||'@example.invalid',phone=''",
    "UPDATE photographers SET name='Fotógrafo de teste '||left(id::text,8),email='fotografo.'||id::text||'@example.invalid'",
    "UPDATE dashboard_users SET username_key='operador_'||replace(id::text,'-','')",
    "UPDATE dashboard_profiles SET display_name='Perfil de teste',avatar=NULL",
    "UPDATE responses SET name='Participante de teste '||left(participant_id::text,8)",
    "UPDATE manual_photographer_assignments SET name='Fotógrafo de teste '||left(id::text,8)",
    "UPDATE calendar_events SET name='Evento de teste '||left(id::text,8),client_name='',location='Local de teste'",
    "UPDATE events SET name='Evento de teste '||left(id::text,8),location='Local de teste'",
    "DELETE FROM settings WHERE key LIKE '%invite%'",
  ];
  for (const statement of sql) await client.query(statement);
  // As contas copiadas não conservam senhas válidas da produção na demonstração.
  const credentials = await passwordCredentials(randomBytes(32).toString("hex"));
  for (const table of ["dashboard_users", "photographers"])
    await client.query(
      `UPDATE ${qualified(table)} SET password_salt=$1,password_hash=$2,must_change_password=true`,
      [credentials.passwordSalt, credentials.passwordHash],
    );
  // Dados de contato em blocos configuráveis também não devem levar clientes à equipe real.
  const settings = await client.query("SELECT id,content FROM site_configuration");
  for (const row of settings.rows) {
    const content = { ...row.content };
    for (const key of Object.keys(content)) {
      if (/whatsapp|email|phone/i.test(key)) content[key] = "";
    }
    await client.query("UPDATE site_configuration SET content=$1 WHERE id=$2", [
      JSON.stringify(content),
      row.id,
    ]);
  }
}

/** Origem em snapshot somente de leitura; destino novo em uma única transação. */
export async function copyDatabase(source, target, { mask = false, onTable = () => {} } = {}) {
  const counts = {};
  await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    const identity = await clusterIdentity(source);
    if (identity === (await clusterIdentity(target)))
      throw new Error("Origem e destino são o mesmo banco; cópia bloqueada.");
    if ((await target.query(tablesQuery)).rowCount)
      throw new Error("O destino precisa estar vazio. Nenhum dado existente será substituído.");
    const sourceTables = (await source.query(tablesQuery)).rows.map((row) => row.name);
    const directory = resolve(root, "backend/db/migrations");
    const migrations = (await readdir(directory))
      .filter((name) => /^\d+_[a-z0-9_]+\.sql$/.test(name))
      .sort();
    const applied = (
      await source.query("SELECT name FROM schema_migrations ORDER BY name")
    ).rows.map((row) => row.name);
    if (JSON.stringify(applied) !== JSON.stringify(migrations))
      throw new Error(
        "O schema da origem não corresponde às migrações deste código. Revise a versão antes de copiar.",
      );
    await target.query("BEGIN");
    try {
      await target.query("CREATE TABLE schema_migrations (name text PRIMARY KEY)");
      for (const file of migrations)
        await target.query(await readFile(resolve(directory, file), "utf8"));
      const targetTables = (await target.query(tablesQuery)).rows.map((row) => row.name);
      if (JSON.stringify(targetTables) !== JSON.stringify(sourceTables))
        throw new Error("As tabelas da origem e do destino diferem. A cópia foi cancelada.");
      // Remove apenas os valores iniciais criados pelas migrações neste destino novo.
      await target.query(`TRUNCATE ${targetTables.map(qualified).join(",")} CASCADE`);
      const dependencies = (
        await source.query(
          "SELECT child.relname AS child,parent.relname AS parent FROM pg_constraint c JOIN pg_class child ON child.oid=c.conrelid JOIN pg_class parent ON parent.oid=c.confrelid JOIN pg_namespace n ON n.oid=child.relnamespace WHERE c.contype='f' AND n.nspname='public'",
        )
      ).rows.map((row) => [row.child, row.parent]);
      for (const table of orderTables(sourceTables, dependencies)) {
        const columns = (
          await source.query(
            "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
            [table],
          )
        ).rows
          .map((row) => identifier(row.column_name))
          .join(",");
        const outgoing = source.query(copy.to(`COPY ${qualified(table)} (${columns}) TO STDOUT`));
        const incoming = target.query(
          copy.from(`COPY ${qualified(table)} (${columns}) FROM STDIN`),
        );
        await pipeline(outgoing, incoming);
        const sourceCount = (
          await source.query(`SELECT count(*)::text AS total FROM ${qualified(table)}`)
        ).rows[0].total;
        const targetCount = (
          await target.query(`SELECT count(*)::text AS total FROM ${qualified(table)}`)
        ).rows[0].total;
        if (sourceCount !== targetCount)
          throw new Error("A conferência de quantidade de registros falhou; cópia cancelada.");
        counts[table] = sourceCount;
        onTable(table, sourceCount);
      }
      for (const row of (
        await source.query("SELECT sequencename FROM pg_sequences WHERE schemaname='public'")
      ).rows) {
        const state = (
          await source.query(
            `SELECT last_value::text,is_called FROM ${qualified(row.sequencename)}`,
          )
        ).rows[0];
        await target.query("SELECT setval($1::regclass,$2::bigint,$3)", [
          `public.${identifier(row.sequencename)}`,
          state.last_value,
          state.is_called,
        ]);
      }
      for (const table of ephemeralTables)
        if (sourceTables.includes(table)) await target.query(`DELETE FROM ${qualified(table)}`);
      if (mask) await maskPersonalData(target);
      await target.query("COMMIT");
    } catch (error) {
      await target.query("ROLLBACK").catch(() => {});
      throw error;
    }
    return counts;
  } finally {
    await source.query("ROLLBACK").catch(() => {});
  }
}
