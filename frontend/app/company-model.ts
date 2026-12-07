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
