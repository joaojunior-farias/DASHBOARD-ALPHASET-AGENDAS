export type SiteSettings = {
  headline: string;
  introduction: string;
  about: string;
  sportsPublished: string;
  sportsTitle: string;
  sportsDescription: string;
  studioTitle: string;
  studioDescription: string;
  whatsapp: string;
  portfolioUrl: string;
  sportsInstagram: string;
  studioInstagram: string;
  banlekUrl: string;
  fotopUrl: string;
  sportsWorkTitle: string;
  sportsWorkDescription: string;
  sportsArtworkUrl: string;
  sportsWhatsapp: string;
  studioWhatsapp: string;
  sportsWorkItems: string;
  sportsInstagramItems: string;
  sportsDemoEvents: string;
};
export type SiteEntry = {
  id: string;
  segment: "sports" | "studio";
  title: string;
  eventDate: string;
  city: string;
  category: string;
  externalUrl: string;
  coverUrl: string;
  coverAssetId: string | null;
  coverRemoteUrl: string;
  platform: string;
  published: boolean;
  featured: boolean;
  sortOrder: number;
  version: number;
  availability?: "available" | "pending" | "unknown";
  availableAt?: string | null;
};
export type SiteVisualItem = { title: string; description: string; imageUrl: string; url: string };
export type InstagramPost = {
  id: string;
  caption: string;
  imageUrl: string;
  url: string;
  timestamp: string;
  author?: string;
  collaboration?: boolean;
};
export type SiteCalendarEvent = {
  id: string;
  title: string;
  eventDate: string;
  gatheringTime: string;
  startTime: string;
  location: string;
  city: string;
  modality: string;
  distances: string;
  whatsapp: string;
  kitPriceCents?: number | null;
  organizer?: string;
  registrationStatus?: "open" | "soon" | "closed";
  coverAssetId: string | null;
  coverRemoteUrl: string;
  coverUrl: string;
  published: boolean;
  featured?: boolean;
  artworkEnabled?: boolean;
  storyAssetId?: string | null;
  feedAssetId?: string | null;
  storyUrl?: string;
  feedUrl?: string;
  version: number;
  demo?: boolean;
};
export type SiteData = {
  calendarEvents?: SiteCalendarEvent[];
  settings: SiteSettings;
  entries: SiteEntry[];
  version: number;
  siteUrl: string;
  instagram?: {
    status: "not_configured" | "connected" | "partial" | "error";
    posts: InstagramPost[];
    includesCollaborations?: boolean;
    simulated?: boolean;
  };
};

export function visualItems(value: string | undefined): SiteVisualItem[] {
  try {
    const items = JSON.parse(value || "[]");
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

// Keep the original starter copy up to date without replacing custom panel edits.
export function homePresentation(settings: SiteSettings) {
  return {
    headline:
      settings.headline === "Histórias que merecem ficar."
        ? "Dois universos. O mesmo olhar."
        : settings.headline,
    introduction:
      settings.introduction ===
      "Fotografia e filmes para o esporte, os encontros e os momentos que fazem parte da sua história."
        ? "Esporte, eventos e conteúdo para marcas. Escolha a Alpha Set que você quer conhecer."
        : settings.introduction,
  };
}
