import type { SiteEntry } from "@/features/public-site/shared/company-model";
export type SportsEntry = SiteEntry & { demo?: boolean };
export const demoEventNames = [
  "CORRIDA ALPHA RUN",
  "TREINÃO DA ORLA",
  "DESAFIO DAS EQUIPES",
  "CIRCUITO DO PARÁ",
  "ALPHA NIGHT RUN",
  "CORRIDA DA SUPERAÇÃO",
  "DESAFIO 5K",
  "PEDAL DA CONQUISTA",
  "TREINO DE DOMINGO",
  "CIRCUITO DAS ÁGUAS",
  "CORRIDA SOLIDÁRIA",
  "ÚLTIMA LARGADA DO ANO",
];
export function sportsEvents(entries: SiteEntry[], includeExamples: boolean): SportsEntry[] {
  const real = entries.filter((entry) => entry.segment === "sports" && entry.published);
  const examples: SportsEntry[] = includeExamples
    ? demoEventNames.map((title, index) => ({
        id: `demo-${index}`,
        title,
        segment: "sports",
        eventDate: `2026-12-${String(26 - index).padStart(2, "0")}`,
        city: "Barcarena • PA",
        category: index % 3 === 0 ? "Corrida de rua" : "Cobertura esportiva",
        externalUrl: "",
        coverUrl: "",
        coverAssetId: null,
        coverRemoteUrl: "",
        platform: "Alpha Set",
        published: true,
        featured: false,
        sortOrder: index,
        version: 1,
        demo: true,
      }))
    : [];
  return [...real]
    .sort(
      (a, b) =>
        (b.eventDate || "").localeCompare(a.eventDate || "") ||
        (a.title || "").localeCompare(b.title || "") ||
        a.id.localeCompare(b.id),
    )
    .concat(examples);
}
export const normalizeSearch = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function contactWhatsapp(phone: string, name: string, subject: string, message: string) {
  const url = new URL(`https://wa.me/${phone}`);
  url.searchParams.set(
    "text",
    `Olá, Alpha Set!\n\nNome: ${name.trim()}\nAssunto: ${subject.trim()}\n\n${message.trim()}`,
  );
  return url.href;
}
export function instagramHandle(url: string) {
  try {
    return "@" + (new URL(url).pathname.split("/").filter(Boolean)[0] || "alphaset_oficial");
  } catch {
    return "@alphaset_oficial";
  }
}

export function albumKey(value: string) {
  try {
    const u = new URL(value);
    const platform = /(^|\.)fotop\.com(\.br)?$/.test(u.hostname)
      ? "fotop"
      : /(^|\.)banlek\.com(\.br)?$/.test(u.hostname) ||
          u.hostname === "esporte.alphasetstudio.com.br"
        ? "banlek"
        : "";
    const id =
      platform === "banlek"
        ? u.pathname.match(/^\/album\/([a-z0-9]+)(?:-|\/|$)/i)?.[1]
        : u.pathname.match(/\/(?:e|id)\/(\d+)(?:\/|$)/)?.[1];
    return platform && id
      ? platform + ":" + id.toLowerCase()
      : u.origin + u.pathname.replace(/\/$/, "");
  } catch {
    return value;
  }
}
export type AlbumPlatform = "" | "Banlek" | "Fotop";
export function albumPlatform(entry: Pick<SiteEntry, "externalUrl">): AlbumPlatform {
  try {
    const host = new URL(entry.externalUrl).hostname.toLowerCase();
    if (host === "esporte.alphasetstudio.com.br" || /(^|\.)banlek\.com(\.br)?$/.test(host))
      return "Banlek";
    if (/(^|\.)fotop\.com(\.br)?$/.test(host)) return "Fotop";
  } catch {}
  return "";
}
export function matchesAlbum(
  entry: SportsEntry,
  query: string,
  date: string,
  platform: AlbumPlatform = "",
) {
  const iso = entry.eventDate || "",
    br = iso.split("-").reverse().join("/");
  return (
    (!platform || albumPlatform(entry) === platform) &&
    (!date || iso === date) &&
    normalizeSearch(
      [entry.title, entry.city, entry.category, iso, br, br.slice(0, 5)].join(" "),
    ).includes(normalizeSearch(query.trim()))
  );
}
export function releaseCountdown(value: string | null | undefined, now: number) {
  if (!value) return "";
  const remaining = Math.ceil((Date.parse(value) - now) / 1000);
  if (!Number.isFinite(remaining) || remaining <= 0) return "";
  const days = Math.floor(remaining / 86400),
    hours = Math.floor((remaining % 86400) / 3600),
    minutes = Math.floor((remaining % 3600) / 60),
    seconds = remaining % 60;
  return `${days ? days + "d " : ""}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// Export the public album fields only, in the same schema accepted by the importer.
export function albumCatalog(entries: SiteEntry[]) {
  return {
    albums: entries
      .filter((entry) => entry.segment === "sports" && albumPlatform(entry))
      .map((entry) => ({
        title: entry.title,
        eventDate: entry.eventDate,
        city: entry.city,
        category: entry.category,
        externalUrl: entry.externalUrl,
        coverUrl: entry.coverRemoteUrl?.startsWith("https://")
          ? entry.coverRemoteUrl
          : entry.coverUrl?.startsWith("https://")
            ? entry.coverUrl
            : "",
        availability: entry.availability || "unknown",
        availableAt: entry.availability === "pending" ? entry.availableAt || null : null,
      })),
  };
}
