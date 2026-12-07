export const defaultSiteSettings = {
  headline: "Histórias que merecem ficar.",
  introduction: "Fotografia e filmes para o esporte, os encontros e os momentos que fazem parte da sua história.",
  about: "A Alpha Set atua com fotografia e filmes em Barcarena e região. Nosso trabalho se divide entre coberturas esportivas, eventos e ensaios em estúdio.",
  sportsTitle: "Seu esforço. Nosso olhar.",
  sportsDescription: "Corridas, ciclismo, treinos e outras coberturas esportivas. Escolha o evento e encontre seus registros.",
  studioTitle: "Cada história tem seu lugar.",
  studioDescription: "Casamentos, 15 anos, ensaios, famílias e eventos. Conheça nosso trabalho e converse com a equipe sobre o seu próximo momento.",
  whatsapp: "5591982257330",
  portfolioUrl: "https://galeria.alphasetstudio.com.br/",
  sportsInstagram: "https://www.instagram.com/alphaset_oficial/",
  studioInstagram: "https://www.instagram.com/alphasetstudio_oficial/",
  banlekUrl: "https://esporte.alphasetstudio.com.br/",
  fotopUrl: "https://alphaset.fotop.com/",
};

export function publicHttpsUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")
      || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")
      || !host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":")) return null;
    return url.href;
  } catch { return null; }
}

export function platformFor(url: string) {
  const host = new URL(url).hostname.toLowerCase();
  if (host === "esporte.alphasetstudio.com.br" || /(^|\.)banlek\.com(\.br)?$/.test(host)) return "Banlek";
  if (/(^|\.)fotop\.com(\.br)?$/.test(host)) return "Fotop";
  return "Galeria";
}
