import type { SiteEntry } from "./company-model";
export type SportsEntry = SiteEntry & { demo?: boolean };
export const demoEventNames = ["CORRIDA ALPHA RUN", "TREINÃO DA ORLA", "DESAFIO DAS EQUIPES", "CIRCUITO DO PARÁ", "ALPHA NIGHT RUN", "CORRIDA DA SUPERAÇÃO", "DESAFIO 5K", "PEDAL DA CONQUISTA", "TREINO DE DOMINGO", "CIRCUITO DAS ÁGUAS", "CORRIDA SOLIDÁRIA", "ÚLTIMA LARGADA DO ANO"];
export function sportsEvents(entries: SiteEntry[], includeExamples: boolean): SportsEntry[] {
  const real = entries.filter(entry => entry.segment === "sports" && entry.published);
  const examples: SportsEntry[] = includeExamples ? demoEventNames.map((title, index) => ({
    id: `demo-${index}`, title, segment: "sports", eventDate: `2026-12-${String(26 - index).padStart(2, "0")}`,
    city: "Barcarena • PA", category: index % 3 === 0 ? "Corrida de rua" : "Cobertura esportiva", externalUrl: "", coverUrl: "",
    coverAssetId: null, coverRemoteUrl: "", platform: "Alpha Set", published: true, featured: false, sortOrder: index, version: 1, demo: true,
  })) : [];
  return [...real, ...examples];
}
export const normalizeSearch = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function contactWhatsapp(phone: string, name: string, subject: string, message: string) {
  const url = new URL(`https://wa.me/${phone}`);
  url.searchParams.set("text", `Olá, Alpha Set!\n\nNome: ${name.trim()}\nAssunto: ${subject.trim()}\n\n${message.trim()}`);
  return url.href;
}
export function instagramHandle(url: string) {
  try { return "@" + (new URL(url).pathname.split("/").filter(Boolean)[0] || "alphaset_oficial"); } catch { return "@alphaset_oficial"; }
}
