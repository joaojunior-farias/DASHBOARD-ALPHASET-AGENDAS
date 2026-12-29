import packageMetadata from "../../package.json";

/** Identidade do produto; a versão é lida do manifesto para evitar números duplicados. */
export const APPLICATION_NAME = "Sistema Gestor - ALPHA SET";
export const APPLICATION_VERSION = packageMetadata.version;

/** A página completa em teste não libera os rascunhos do site de produção. */
export function isTestEnvironment() {
  return ["development", "homologation"].includes(process.env.APP_ENV || "");
}
export function isTestPreview() {
  return isTestEnvironment() && process.env.SITE_PREVIEW_ENABLED === "true";
}
