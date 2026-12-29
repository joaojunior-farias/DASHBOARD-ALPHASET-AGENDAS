import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile, chmod } from "node:fs/promises";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import {
  applicationEnvironment,
  assertDatabaseEnvironment,
  databaseIdentity,
} from "../../backend/src/shared/environment/environment.ts";

export const root = fileURLToPath(new URL("../../", import.meta.url));
export const profiles = { desenvolvimento: "development", homologacao: "homologation" };
const localKeys = [
  "CONNECTION_MODE",
  "APP_ENV",
  "DATABASE_URL",
  "DATABASE_EXPECTED_HOST",
  "DATABASE_EXPECTED_PORT",
  "DATABASE_EXPECTED_NAME",
  "DATABASE_FORBIDDEN_TARGETS",
  "ADMIN_USERNAME",
  "ADMIN_PASSWORD",
  "SESSION_SECRET",
  "MFA_ENCRYPTION_KEY",
  "API_SERVICE_TOKEN",
  "API_PUBLIC_TOKEN",
  "SITE_PREVIEW_ENABLED",
  "INTEGRATIONS_MODE",
];

export function profilePath(profile) {
  if (!Object.hasOwn(profiles, profile))
    throw new Error("Use o ambiente desenvolvimento ou homologacao.");
  return resolve(root, ".local", `${profile}.env`);
}
export async function readProfile(profile) {
  try {
    return parseEnv(await readFile(profilePath(profile), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT")
      throw new Error(`Execute npm run local:preparar e configure .local/${profile}.env.`);
    throw error;
  }
}
export async function writeProfile(profile, values) {
  await mkdir(resolve(root, ".local"), { recursive: true, mode: 0o700 });
  const content =
    "# Credenciais locais: nunca versionar.\n" +
    localKeys.map((key) => `${key}=${JSON.stringify(values[key] || "")}`).join("\n") +
    "\n";
  await writeFile(profilePath(profile), content, { mode: 0o600 });
  await chmod(profilePath(profile), 0o600);
}
export async function prepareProfile(profile) {
  try {
    await readFile(profilePath(profile));
    return false;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  await writeProfile(profile, {
    CONNECTION_MODE: "railway-tunnel",
    APP_ENV: profiles[profile],
    DATABASE_URL: "",
    DATABASE_EXPECTED_HOST: "",
    DATABASE_EXPECTED_PORT: "",
    DATABASE_EXPECTED_NAME: "",
    ADMIN_USERNAME: "AlphaSetTeste",
    ADMIN_PASSWORD: randomBytes(18).toString("base64url"),
    ...Object.fromEntries(
      ["SESSION_SECRET", "MFA_ENCRYPTION_KEY", "API_SERVICE_TOKEN", "API_PUBLIC_TOKEN"].map(
        (key) => [key, randomBytes(32).toString("hex")],
      ),
    ),
    SITE_PREVIEW_ENABLED: "true",
    INTEGRATIONS_MODE: "mock",
  });
  return true;
}

/** Nunca herda DATABASE_URL ou tokens do shell nem dos arquivos .env legados. */
export function childEnvironment(config, extra = {}) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
      /^(PATH|HOME|USER|LOGNAME|SHELL|TMPDIR|TEMP|TMP|LANG|LC_.+|TERM|COLORTERM|SystemRoot|WINDIR|NODE_EXTRA_CA_CERTS)$/.test(
        key,
      ),
    ),
  );
  return { ...env, ...config, ...extra };
}
export async function validateProfile(profile) {
  const config = await readProfile(profile);
  if (applicationEnvironment(config) !== profiles[profile])
    throw new Error("O APP_ENV não corresponde ao perfil selecionado.");
  if (config.CONNECTION_MODE === "railway-tunnel") return config;
  if (config.CONNECTION_MODE !== "direct")
    throw new Error("CONNECTION_MODE deve ser railway-tunnel ou direct.");
  assertDatabaseEnvironment(config);
  // Mesmo um perfil cadastrado por engano não pode reutilizar a conexão dos .env antigos.
  for (const name of [".env", "backend/.env"]) {
    try {
      const old = parseEnv(await readFile(resolve(root, name), "utf8"));
      if (
        old.DATABASE_URL &&
        JSON.stringify(databaseIdentity(old.DATABASE_URL)) ===
          JSON.stringify(databaseIdentity(config.DATABASE_URL))
      )
        throw new Error("O banco selecionado está em um .env legado. Use um banco novo e isolado.");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return config;
}
