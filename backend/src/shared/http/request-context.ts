type Site = "dashboard" | "agenda" | "site";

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
  const dashboard = readOrigin("DASHBOARD_URL");
  const agenda = readOrigin("AGENDA_URL");
  if (dashboard.hostname === agenda.hostname) {
    throw new Error("Use nomes de host diferentes para o painel e a agenda.");
  }

  const host = headers.get("x-alpha-set-host")?.toLowerCase();
  if (dashboard.host === host) return { kind: "dashboard" as const, origin: dashboard, agenda };
  if (agenda.host === host) return { kind: "agenda" as const, origin: agenda, agenda };
  const publicSite = readOrigin("SITE_URL");
  if (publicSite.hostname === dashboard.hostname || publicSite.hostname === agenda.hostname) {
    if (publicSite.host === dashboard.host || publicSite.host === agenda.host)
      throw new Error("SITE_URL precisa ser diferente dos domínios privados.");
  }
  if (
    publicSite.host === host ||
    (publicSite.protocol === "https:" &&
      !publicSite.hostname.startsWith("www.") &&
      "www." + publicSite.host === host)
  )
    return { kind: "site" as const, origin: publicSite, agenda };
  return null;
}

export function acceptsJson(headers: Pick<Headers, "get">, origin: URL) {
  const type = headers.get("content-type")?.split(";")[0].trim();
  const sender = headers.get("origin");
  return (
    type === "application/json" &&
    sender === origin.origin &&
    headers.get("sec-fetch-site") !== "cross-site"
  );
}

export function cookieOptions(origin: URL, maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: origin.protocol === "https:",
    maxAge,
  };
}

export function loginRequired(site: Site) {
  return site === "dashboard"
    ? "Entre com sua senha para abrir o painel."
    : "Entre com seu e-mail e senha para abrir a agenda.";
}
