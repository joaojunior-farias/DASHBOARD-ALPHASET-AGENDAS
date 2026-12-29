import { applicationEnvironment } from "../../shared/environment/environment.js";
import { publicHttpsUrl } from "../../modules/site/site.model.js";
export type InstagramPost = {
  id: string;
  caption: string;
  imageUrl: string;
  url: string;
  timestamp: string;
  author?: string;
  collaboration?: boolean;
};
export type InstagramFeed = {
  status: "not_configured" | "connected" | "partial" | "error";
  posts: InstagramPost[];
  includesCollaborations?: boolean;
  simulated?: boolean;
};
let cache: { key: string; until: number; feed: InstagramFeed } | undefined;

export function instagramPosts(value: unknown, collaboration = false): InstagramPost[] {
  if (!value || typeof value !== "object" || !Array.isArray((value as { data?: unknown }).data))
    return [];
  const rows = (value as { data: Record<string, unknown>[] }).data;
  return rows
    .slice(0, 12)
    .flatMap((row) => {
      if (
        !row ||
        typeof row !== "object" ||
        typeof row.id !== "string" ||
        typeof row.permalink !== "string"
      )
        return [];
      const url = publicHttpsUrl(row.permalink);
      const imageUrl = publicHttpsUrl(
        row.media_type === "VIDEO" ? row.thumbnail_url : row.media_url,
      );
      if (!url || !/^https:\/\/(www\.)?instagram\.com\//i.test(url) || !imageUrl) return [];
      return [
        {
          id: row.id,
          caption:
            typeof row.caption === "string" ? row.caption.slice(0, 800) : "Publicação da Alpha Set",
          imageUrl,
          url,
          timestamp: typeof row.timestamp === "string" ? row.timestamp : "",
          ...(typeof row.username === "string" && /^[a-zA-Z0-9_.]{1,30}$/.test(row.username)
            ? { author: row.username }
            : {}),
          ...(collaboration ? { collaboration: true } : {}),
        },
      ];
    })
    .sort(recentFirst);
}

const recentFirst = (a: InstagramPost, b: InstagramPost) =>
  (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0);
export function mergeInstagramPosts(...sources: InstagramPost[][]): InstagramPost[] {
  const unique = new Map<string, InstagramPost>();
  for (const post of sources.flat()) if (!unique.has(post.id)) unique.set(post.id, post);
  return [...unique.values()].sort(recentFirst).slice(0, 12);
}

export async function instagramFeed(fetcher: typeof fetch = fetch): Promise<InstagramFeed> {
  if (process.env.INTEGRATIONS_MODE === "mock") {
    if (applicationEnvironment() === "production")
      throw new Error("Instagram simulado não é permitido em produção.");
    return {
      status: "connected",
      simulated: true,
      includesCollaborations: false,
      posts: Array.from({ length: 6 }, (_, index) => ({
        id: `local-${index + 1}`,
        caption: `Simulação de Instagram · cobertura ${index + 1}`,
        imageUrl: "/capa-corrida.jpg",
        url: "https://www.instagram.com/alphaset_oficial/",
        timestamp: new Date(Date.UTC(2026, 11, 29 - index, 12)).toISOString(),
        author: "alpha_set_teste",
      })),
    };
  }
  const token = process.env.INSTAGRAM_ACCESS_TOKEN,
    account = process.env.INSTAGRAM_ACCOUNT_ID;
  const version = process.env.INSTAGRAM_API_VERSION || "v27.0";
  const mode = process.env.INSTAGRAM_LOGIN_MODE || "unified";
  if (!token || !account) return { status: "not_configured", posts: [] };
  if (
    !/^\d{3,40}$/.test(account) ||
    !/^v\d{1,2}\.0$/.test(version) ||
    !["unified", "instagram"].includes(mode)
  )
    return { status: "error", posts: [] };
  const origin = mode === "unified" ? "https://graph.facebook.com" : "https://graph.instagram.com";
  const key = `${mode}:${account}:${version}:${token}`;
  if (cache?.key === key && cache.until > Date.now()) return cache.feed;
  async function readMedia(edge: "media" | "collaborative_media") {
    const url = new URL(`${origin}/${version}/${account}/${edge}`);
    url.searchParams.set(
      "fields",
      "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,username",
    );
    url.searchParams.set("limit", "12");
    const response = await fetcher(url, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(4000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("Instagram indisponível");
    const body: unknown = await response.json();
    if (!body || typeof body !== "object" || !Array.isArray((body as { data?: unknown }).data))
      throw new Error("Resposta inválida do Instagram");
    return instagramPosts(body, edge === "collaborative_media");
  }
  const results = await Promise.allSettled(
    mode === "unified"
      ? [readMedia("media"), readMedia("collaborative_media")]
      : [readMedia("media")],
  );
  const successful = results.filter(
    (result): result is PromiseFulfilledResult<InstagramPost[]> => result.status === "fulfilled",
  );
  const status =
    successful.length === results.length ? "connected" : successful.length ? "partial" : "error";
  const feed: InstagramFeed = {
    status,
    posts: successful.length
      ? mergeInstagramPosts(...successful.map((result) => result.value))
      : cache?.key === key
        ? cache.feed.posts
        : [],
    includesCollaborations: mode === "unified" && results[1]?.status === "fulfilled",
  };
  cache = { key, until: Date.now() + (status === "connected" ? 5 * 60 * 1000 : 30_000), feed };
  return feed;
}
