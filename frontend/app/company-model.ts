export type SiteSettings = {
  headline: string; introduction: string; about: string; sportsTitle: string; sportsDescription: string;
  studioTitle: string; studioDescription: string; whatsapp: string; portfolioUrl: string; sportsInstagram: string;
  studioInstagram: string; banlekUrl: string; fotopUrl: string;
};
export type SiteEntry = {
  id: string; segment: "sports" | "studio"; title: string; eventDate: string; city: string; category: string;
  externalUrl: string; coverUrl: string; coverAssetId: string | null; coverRemoteUrl: string;
  platform: string; published: boolean; featured: boolean; sortOrder: number; version: number;
};
export type SiteData = { settings: SiteSettings; entries: SiteEntry[]; version: number; siteUrl: string };

// Keep the original starter copy up to date without replacing custom panel edits.
export function homePresentation(settings: SiteSettings) {
  return {
    headline: settings.headline === "Histórias que merecem ficar." ? "Dois universos. O mesmo olhar." : settings.headline,
    introduction: settings.introduction === "Fotografia e filmes para o esporte, os encontros e os momentos que fazem parte da sua história."
      ? "Esporte, eventos e conteúdo para marcas. Escolha a Alpha Set que você quer conhecer."
      : settings.introduction,
  };
}
