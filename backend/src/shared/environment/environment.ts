/** Regras de isolamento compartilhadas pelo backend e pelas ferramentas locais. */
export type Environment = Record<string, string | undefined>;
export type ApplicationEnvironment = "production" | "development" | "homologation";

export function applicationEnvironment(env: Environment = process.env): ApplicationEnvironment {
  const value = env.APP_ENV || "production";
  if (!["production", "development", "homologation"].includes(value)) {
    throw new Error("APP_ENV deve ser production, development ou homologation.");
  }
  return value as ApplicationEnvironment;
}

export function previewEnabled(env: Environment = process.env) {
  return applicationEnvironment(env) !== "production" && env.SITE_PREVIEW_ENABLED === "true";
}

export function databaseIdentity(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("DATABASE_URL deve ser uma conexão PostgreSQL válida.");
  }
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    !url.pathname.slice(1)
  ) {
    throw new Error("DATABASE_URL deve informar servidor e banco PostgreSQL.");
  }
  return {
    host: url.hostname.toLowerCase(),
    port: url.port || "5432",
    database: decodeURIComponent(url.pathname.slice(1)),
  };
}

export function assertDatabaseEnvironment(env: Environment = process.env) {
  const environment = applicationEnvironment(env);
  if (!env.DATABASE_URL) throw new Error("Configure DATABASE_URL do ambiente selecionado.");
  const identity = databaseIdentity(env.DATABASE_URL);
  if (environment === "production") {
    if (env.SITE_PREVIEW_ENABLED === "true" || env.INTEGRATIONS_MODE === "mock") {
      throw new Error("Prévia de testes e integrações simuladas não são permitidas em produção.");
    }
    return identity;
  }
  if (!env.DATABASE_EXPECTED_HOST || !env.DATABASE_EXPECTED_NAME || !env.DATABASE_EXPECTED_PORT) {
    throw new Error(
      "Registre DATABASE_EXPECTED_HOST, DATABASE_EXPECTED_PORT e DATABASE_EXPECTED_NAME do banco de testes.",
    );
  }
  if (
    identity.host !== env.DATABASE_EXPECTED_HOST.toLowerCase() ||
    identity.port !== env.DATABASE_EXPECTED_PORT ||
    identity.database !== env.DATABASE_EXPECTED_NAME
  ) {
    throw new Error(
      "A conexão não corresponde ao banco de testes cadastrado. Nenhuma operação foi iniciada.",
    );
  }
  const forbidden = env.DATABASE_FORBIDDEN_TARGETS ? env.DATABASE_FORBIDDEN_TARGETS.split(",") : [];
  if (forbidden.includes(`${identity.host}:${identity.port}/${identity.database}`)) {
    throw new Error("Conexão bloqueada: este destino pertence a outro ambiente.");
  }
  const railwayEnvironment = env.RAILWAY_ENVIRONMENT_NAME;
  if (
    railwayEnvironment &&
    railwayEnvironment !== (environment === "development" ? "desenvolvimento" : "homologacao")
  ) {
    throw new Error("O ambiente Railway não corresponde ao APP_ENV configurado.");
  }
  return identity;
}
