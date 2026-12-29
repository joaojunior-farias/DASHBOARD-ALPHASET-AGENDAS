import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { publicHttpsUrl, platformFor } from "../../modules/site/site.model.js";

export function publicAddress(address: string) {
  if (isIP(address) === 4) {
    const [a, b] = address.split(".").map(Number);
    return (
      a > 0 &&
      a < 224 &&
      a !== 10 &&
      a !== 127 &&
      !(a === 169 && b === 254) &&
      !(a === 172 && b >= 16 && b <= 31) &&
      !(a === 192 && (b === 168 || b === 0)) &&
      !(a === 100 && b >= 64 && b <= 127) &&
      !(a === 198 && (b === 18 || b === 19))
    );
  }
  if (isIP(address) !== 6) return false;
  const value = address.toLowerCase();
  return (
    !value.startsWith("::") && !/^(fc|fd|fe[89ab])/.test(value) && !value.startsWith("2001:db8:")
  );
}

export function permittedPreviewUrl(input: unknown) {
  const normalized = publicHttpsUrl(input);
  return normalized && platformFor(normalized) !== "Galeria" ? normalized : null;
}

function unescape(value: string) {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, number: string) => {
      const code = Number(number);
      return code <= 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

export function metadataFromHtml(html: string, pageUrl: string) {
  const meta = new Map<string, string>();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attributes = new Map<string, string>();
    for (const match of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))
      attributes.set(match[1].toLowerCase(), unescape(match[2] ?? match[3]));
    const key = attributes.get("property") ?? attributes.get("name");
    if (key && attributes.has("content")) meta.set(key.toLowerCase(), attributes.get("content")!);
  }
  let coverUrl = "";
  try {
    coverUrl =
      publicHttpsUrl(
        new URL(meta.get("og:image") ?? meta.get("twitter:image") ?? "", pageUrl).href,
      ) ?? "";
  } catch {}
  if (!meta.get("og:image") && !meta.get("twitter:image")) coverUrl = "";
  const title =
    meta.get("og:title") ?? unescape(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "");
  return { title: title.trim().slice(0, 140), coverUrl, platform: platformFor(pageUrl) };
}

export async function previewEventLink(input: unknown) {
  const { previewCatalog } = await import("./catalog.service.js");
  const result = await previewCatalog(input);
  if (result.albums.length !== 1)
    throw new Error("Use Importar catálogo para trazer vários álbuns desta loja.");
  return { ...result.albums[0], platform: platformFor(result.albums[0].externalUrl) };
}
