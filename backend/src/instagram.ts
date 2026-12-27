import { publicHttpsUrl } from "./site-model.js";
export type InstagramPost = { id: string; caption: string; imageUrl: string; url: string; timestamp: string };
export type InstagramFeed = { status: "not_configured" | "connected" | "error"; posts: InstagramPost[] };
let cache: { key: string; until: number; feed: InstagramFeed } | undefined;

export function instagramPosts(value: unknown): InstagramPost[] {
  if (!value || typeof value !== "object" || !Array.isArray((value as { data?: unknown }).data)) return [];
  const rows = (value as { data: Record<string, unknown>[] }).data;
  return rows.slice(0, 12).flatMap(row => {
    if (!row || typeof row !== "object" || typeof row.id !== "string" || typeof row.permalink !== "string") return [];
    const url = publicHttpsUrl(row.permalink);
    const imageUrl = publicHttpsUrl(row.media_type === "VIDEO" ? row.thumbnail_url : row.media_url);
    if (!url || !/^https:\/\/(www\.)?instagram\.com\//i.test(url) || !imageUrl) return [];
    return [{ id: row.id, caption: typeof row.caption === "string" ? row.caption.slice(0, 800) : "Publicação da Alpha Set", imageUrl, url,
      timestamp: typeof row.timestamp === "string" ? row.timestamp : "" }];
  }).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function instagramFeed(fetcher: typeof fetch = fetch): Promise<InstagramFeed> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN, account = process.env.INSTAGRAM_ACCOUNT_ID;
  const version = process.env.INSTAGRAM_API_VERSION || "v27.0";
  const mode = process.env.INSTAGRAM_LOGIN_MODE || "unified";
  if (!token || !account) return { status: "not_configured", posts: [] };
  if (!/^\d{3,40}$/.test(account) || !/^v\d{1,2}\.0$/.test(version) || !["unified", "instagram"].includes(mode)) return { status: "error", posts: [] };
  const origin = mode === "unified" ? "https://graph.facebook.com" : "https://graph.instagram.com";
  const key = `${mode}:${account}:${version}:${token}`;
  if (cache?.key === key && cache.until > Date.now()) return cache.feed;
  try {
    const url = new URL(`${origin}/${version}/${account}/media`);
    url.searchParams.set("fields", "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp");
    url.searchParams.set("limit", "12");
    const response = await fetcher(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4000), redirect: "error" });
    if (!response.ok) throw new Error("Instagram indisponível");
    const feed: InstagramFeed = { status: "connected", posts: instagramPosts(await response.json()) };
    cache = { key, until: Date.now() + 5 * 60 * 1000, feed };
    return feed;
  } catch {
    const feed: InstagramFeed = { status: "error", posts: cache?.key === key ? cache.feed.posts : [] };
    cache = { key, until: Date.now() + 30_000, feed };
    return feed;
  }
}
