/** Resolve o papel do host para separar site público, dashboard e agenda em seus respectivos deploys. */
function readOrigin(variable: string) {
  const value =
    process.env[variable] ||
    (variable === "SITE_URL" ? "https://alphasetstudio.com.br" : undefined);
  if (!value) throw new Error("Configure " + variable + ".");
  const url = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(loopback && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      variable + " deve ser a origem completa, sem caminho. Use HTTPS fora do computador.",
    );
  }
  return url;
}

export function requestSite(headers: Pick<Headers, "get">) {
  const mode = process.env.FRONTEND_MODE || "internal";
  const host = headers.get("host")?.toLowerCase();
  if (mode === "public") {
    const origin = readOrigin("SITE_URL");
    if (
      origin.host === host ||
      (origin.protocol === "https:" &&
        !origin.hostname.startsWith("www.") &&
        "www." + origin.host === host)
    )
      return { kind: "site" as const, origin, agenda: origin };
    return null;
  }
  if (mode !== "internal") throw new Error("FRONTEND_MODE precisa ser internal ou public.");
  const dashboard = readOrigin("DASHBOARD_URL");
  const agenda = readOrigin("AGENDA_URL");
  if (dashboard.hostname === agenda.hostname)
    throw new Error("Use hosts diferentes para o painel e a agenda.");
  if (dashboard.host === host) return { kind: "dashboard" as const, origin: dashboard, agenda };
  if (agenda.host === host) return { kind: "agenda" as const, origin: agenda, agenda };
  return null;
}
