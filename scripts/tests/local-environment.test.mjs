import { readFileSync } from "node:fs";
import { validateTunnelTarget } from "../local/tunnel.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import {
  applicationEnvironment,
  assertDatabaseEnvironment,
  previewEnabled,
} from "../../backend/src/shared/environment/environment.ts";
import { childEnvironment } from "../local/config.mjs";
import { frontendEnvironment } from "../local/runtime.mjs";

const config = {
  APP_ENV: "development",
  DATABASE_URL: "postgresql://tester:secret@db.example:5433/dev",
  DATABASE_EXPECTED_HOST: "db.example",
  DATABASE_EXPECTED_PORT: "5433",
  DATABASE_EXPECTED_NAME: "dev",
  API_SERVICE_TOKEN: "private-token",
  API_PUBLIC_TOKEN: "read-token",
  ADMIN_PASSWORD: "private-password",
  SESSION_SECRET: "private-session",
  SITE_PREVIEW_ENABLED: "true",
};
test("perfil de testes recusa banco trocado, destino proibido e ambiente Railway incompatível", () => {
  assert.deepEqual(assertDatabaseEnvironment(config), {
    host: "db.example",
    port: "5433",
    database: "dev",
  });
  assert.throws(
    () =>
      assertDatabaseEnvironment({
        ...config,
        DATABASE_URL: "postgres://x:x@prod.example:5433/dev",
      }),
    /não corresponde/,
  );
  assert.throws(
    () =>
      assertDatabaseEnvironment({ ...config, DATABASE_FORBIDDEN_TARGETS: "db.example:5433/dev" }),
    /bloqueada/,
  );
  assert.throws(
    () => assertDatabaseEnvironment({ ...config, RAILWAY_ENVIRONMENT_NAME: "production" }),
    /Railway/,
  );
  assert.throws(
    () => assertDatabaseEnvironment({ ...config, DATABASE_EXPECTED_HOST: "" }),
    /Registre/,
  );
});
test("produção continua padrão e nunca habilita prévia ou Instagram simulado", () => {
  assert.equal(applicationEnvironment({}), "production");
  assert.equal(previewEnabled({ SITE_PREVIEW_ENABLED: "true" }), false);
  assert.equal(previewEnabled(config), true);
  assert.throws(
    () => assertDatabaseEnvironment({ ...config, APP_ENV: "production" }),
    /não são permitidas/,
  );
  assert.throws(() => applicationEnvironment({ APP_ENV: "dev" }), /APP_ENV/);
});
test("frontend público recebe apenas seu token de leitura", () => {
  const env = frontendEnvironment(config, "public");
  assert.equal(env.API_PUBLIC_TOKEN, "read-token");
  for (const key of [
    "DATABASE_URL",
    "API_SERVICE_TOKEN",
    "ADMIN_PASSWORD",
    "SESSION_SECRET",
    "MFA_ENCRYPTION_KEY",
  ])
    assert.equal(env[key], undefined);
  const internal = frontendEnvironment(config, "internal");
  assert.equal(internal.API_SERVICE_TOKEN, "private-token");
  assert.equal(internal.API_PUBLIC_TOKEN, undefined);
  assert.equal(internal.DATABASE_URL, undefined);
});
test("processos locais não herdam credenciais de produção do shell", () => {
  const old = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "postgres://production";
  try {
    assert.equal(childEnvironment({}).DATABASE_URL, undefined);
  } finally {
    if (old === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = old;
  }
});

test("IDs de produção não podem ser usados no túnel de um perfil local de testes", () => {
  const definitions = JSON.parse(
    readFileSync(new URL("../../ops/railway-environments.json", import.meta.url), "utf8"),
  );
  assert.equal(
    validateTunnelTarget("desenvolvimento", definitions).database,
    definitions.desenvolvimento.database,
  );
  for (const field of ["environment", "database"]) {
    const changed = structuredClone(definitions);
    changed.desenvolvimento[field] = changed.production[field];
    assert.throws(() => validateTunnelTarget("desenvolvimento", changed), /Produção não pode/);
  }
  const shared = structuredClone(definitions);
  shared.homologacao.database = shared.desenvolvimento.database;
  assert.throws(() => validateTunnelTarget("homologacao", shared), /precisam de ambientes/);
});
