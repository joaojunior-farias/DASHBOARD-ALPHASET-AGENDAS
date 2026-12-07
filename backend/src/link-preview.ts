import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { publicHttpsUrl, platformFor } from "./site-model.js";

export function publicAddress(address: string) {
  if (isIP(address) === 4) {
    const [a, b] = address.split(".").map(Number);
    return a > 0 && a < 224 && a !== 10 && a !== 127 && !(a === 169 && b === 254)
      && !(a === 172 && b >= 16 && b <= 31) && !(a === 192 && (b === 168 || b === 0))
      && !(a === 100 && b >= 64 && b <= 127) && !(a === 198 && (b === 18 || b === 19));
  }
  if (isIP(address) !== 6) return false;
  const value = address.toLowerCase();
  return !value.startsWith("::") && !/^(fc|fd|fe[89ab])/.test(value) && !value.startsWith("2001:db8:");
}

export function permittedPreviewUrl(input: unknown) {
  const normalized = publicHttpsUrl(input);
  return normalized && platformFor(normalized) !== "Galeria" ? normalized : null;
}

function unescape(value: string) {
  return value.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, number: string) => { const code = Number(number); return code <= 0x10ffff ? String.fromCodePoint(code) : ""; });
}

export function metadataFromHtml(html: string, pageUrl: string) {
  const meta = new Map<string, string>();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attributes = new Map<string, string>();
    for (const match of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attributes.set(match[1].toLowerCase(), unescape(match[2] ?? match[3]));
    const key = attributes.get("property") ?? attributes.get("name");
    if (key && attributes.has("content")) meta.set(key.toLowerCase(), attributes.get("content")!);
  }
  let coverUrl = "";
  try { coverUrl = publicHttpsUrl(new URL(meta.get("og:image") ?? meta.get("twitter:image") ?? "", pageUrl).href) ?? ""; } catch {}
  if (!meta.get("og:image") && !meta.get("twitter:image")) coverUrl = "";
  const title = meta.get("og:title") ?? unescape(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "");
  return { title: title.trim().slice(0, 140), coverUrl, platform: platformFor(pageUrl) };
}

export async function previewEventLink(input: unknown) {
  const initial = permittedPreviewUrl(input);
  if (!initial) throw new Error("Use o link de um evento da Banlek ou Fotop. Para outras galerias, cadastre a capa manualmente.");
  let target: string = initial;
  for (let redirects = 0; redirects < 4; redirects++) {
    const addresses = await lookup(new URL(target).hostname, { all: true });
    if (!addresses.length || addresses.some(row => !publicAddress(row.address))) throw new Error("Endereço indisponível para consulta.");
    const response: Response = await fetch(target, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { accept: "text/html" } });
    if (response.status >= 300 && response.status < 400) {
      const location: string | null = response.headers.get("location");
      await response.body?.cancel();
      const next: string | null = location && permittedPreviewUrl(new URL(location, target).href);
      if (!next) break;
      target = next;
      continue;
    }
    if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) { await response.body?.cancel(); break; }
    const reader = response.body?.getReader();
    if (!reader) break;
    const decoder = new TextDecoder(); let html = ""; let bytes = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > 1_000_000) break;
        html += decoder.decode(chunk.value, { stream: true });
      }
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
    return metadataFromHtml(html, target);
  }
  throw new Error("Não foi possível obter a capa. Você pode enviar uma imagem manualmente.");
}
