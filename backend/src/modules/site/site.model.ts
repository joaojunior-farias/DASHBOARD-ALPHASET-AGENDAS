import { siteVideoId } from "./media/video.model.js";

export const defaultSiteSettings = {
  headline: "Dois universos. O mesmo olhar.",
  introduction:
    "Esporte, eventos e conteúdo para marcas. Escolha a Alpha Set que você quer conhecer.",
  about:
    "A Alpha Set atua com fotografia e filmes em Barcarena e região. Nosso trabalho se divide entre coberturas esportivas, eventos e ensaios em estúdio.",
  sportsPublished: "false",
  sportsTitle: "Seu esforço. Nosso olhar.",
  sportsDescription:
    "Corridas, ciclismo, treinos e outras coberturas esportivas. Escolha o evento e encontre seus registros.",
  studioTitle: "Cada história tem seu lugar.",
  studioDescription:
    "Casamentos, 15 anos, ensaios, famílias e eventos. Conheça nosso trabalho e converse com a equipe sobre o seu próximo momento.",
  whatsapp: "5591982257330",
  portfolioUrl: "https://galeria.alphasetstudio.com.br/",
  sportsInstagram: "https://www.instagram.com/alphaset_oficial/",
  studioInstagram: "https://www.instagram.com/alphasetstudio_oficial/",
  banlekUrl: "https://esporte.alphasetstudio.com.br/",
  fotopUrl: "https://alphaset.fotop.com/",
  sportsHeroTitle: "SEU MOMENTO EM FOCO.",
  sportsHeroDescription:
    "Da largada à sua conquista, a Alpha Set registra a energia do esporte. Encontre suas fotos e reviva cada instante.",
  sportsWorkTitle: "Grandes momentos. Nosso olhar.",
  sportsWorkDescription:
    "Da preparação à linha de chegada, registramos a energia, a superação e as conquistas de quem vive o esporte.",
  sportsRegistrationUrl: "",
  sportsArtworkUrl: "",
  sportsWhatsapp: "",
  studioWhatsapp: "",
  sportsBannerItems: "[]",
  sportsWorkItems: "[]",
  sportsInstagramItems: "[]",
  sportsDemoEvents: "true",
};

export function sportsSitePublished(content: Record<string, string> | undefined) {
  return content?.sportsPublished === "true";
}
export const previewSettingKeys = [
  "sportsHeroTitle",
  "sportsHeroDescription",
  "sportsWorkTitle",
  "sportsWorkDescription",
  "sportsRegistrationUrl",
  "sportsArtworkUrl",
  "sportsBannerItems",
  "sportsWorkItems",
  "sportsInstagramItems",
  "sportsDemoEvents",
] as const;
export function effectiveSiteSettings(
  content: Record<string, string> | undefined,
  publicRead: boolean,
) {
  const settings = { ...defaultSiteSettings, ...content };
  if (publicRead) for (const key of previewSettingKeys) settings[key] = defaultSiteSettings[key];
  return settings;
}
export type SiteVisualItem = { title: string; description: string; imageUrl: string; url: string };
export function parseVisualItems(
  value: unknown,
  instagram = false,
  maxItems = 12,
  allowVideo = false,
): SiteVisualItem[] | null {
  if (typeof value !== "string" || value.length > 20000) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length > maxItems) return null;
  const result: SiteVisualItem[] = [];
  for (const row of parsed) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const fields: Record<string, string> = {};
    for (const [key, max] of [
      ["title", 140],
      ["description", 800],
      ["imageUrl", 2048],
      ["url", 2048],
    ] as const) {
      const input = row[key] ?? "";
      if (
        typeof input !== "string" ||
        input.length > max ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(input)
      )
        return null;
      fields[key] = input.trim();
    }
    if (!fields.title || !fields.imageUrl) return null;
    if (
      !publicHttpsUrl(fields.imageUrl) &&
      !/^\/api\/site\/imagem\?id=[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(
        fields.imageUrl,
      ) &&
      fields.imageUrl !== "/capa-corrida.jpg" &&
      !(allowVideo && !instagram && siteVideoId(fields.imageUrl))
    )
      return null;
    if (fields.url && !publicHttpsUrl(fields.url)) return null;
    if (
      instagram &&
      (!fields.url || !/^https:\/\/(www\.)?instagram\.com\/(p|reel|reels)\//i.test(fields.url))
    )
      return null;
    result.push(fields as SiteVisualItem);
  }
  return result;
}

export function publicHttpsUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443") ||
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      !host.includes(".") ||
      /^[\d.]+$/.test(host) ||
      host.includes(":")
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

export function platformFor(url: string) {
  const host = new URL(url).hostname.toLowerCase();
  if (host === "esporte.alphasetstudio.com.br" || /(^|\.)banlek\.com(\.br)?$/.test(host))
    return "Banlek";
  if (/(^|\.)fotop\.com(\.br)?$/.test(host)) return "Fotop";
  return "Galeria";
}
