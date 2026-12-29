/** Integração com catálogos externos de álbuns. Mantém os detalhes dos provedores fora das rotas do site. */
import { load } from "cheerio";
import { lookup } from "node:dns/promises";
import { publicAddress } from "./link-preview.service.js";
import { platformFor, publicHttpsUrl } from "../../modules/site/site.model.js";
export type AlbumAvailability = "available" | "pending" | "unknown";
export type CatalogAlbum = {
  title: string;
  eventDate: string;
  city: string;
  category: string;
  externalUrl: string;
  coverUrl: string;
  availability: AlbumAvailability;
  availableAt: string | null;
};
export class CatalogError extends Error {
  constructor(
    message: string,
    public code = "invalid",
  ) {
    super(message);
  }
}
export function catalogUrl(value: unknown) {
  const normalized = publicHttpsUrl(value);
  if (!normalized) return null;
  const url = new URL(normalized);
  if (
    /^(dashboard|painel)\./i.test(url.hostname) ||
    platformFor(normalized) === "Galeria" ||
    /^\/(dashboard|painel|login|admin)(\/|$)/i.test(url.pathname)
  )
    return null;
  url.hash = "";
  for (const key of [...url.searchParams.keys()])
    if (/^utm_|^fbclid$|^gclid$/i.test(key)) url.searchParams.delete(key);
  return url.href;
}
export function albumIdentity(value: string) {
  const valid = catalogUrl(value);
  if (!valid) return null;
  const u = new URL(valid),
    platform = platformFor(valid);
  const id =
    platform === "Banlek"
      ? u.pathname.match(/^\/album\/([a-z0-9]+)(?:-|\/|$)/i)?.[1]
      : u.pathname.match(/\/(?:e|id)\/(\d+)(?:\/|$)/)?.[1];
  return id ? `${platform.toLowerCase()}:${id.toLowerCase()}` : null;
}
export function catalogDate(value: unknown) {
  if (typeof value !== "string") return "";
  let candidate = value.trim().match(/^\d{4}-\d{2}-\d{2}/)?.[0] || "";
  if (!candidate) {
    const m = value.match(/\b(\d{2})[/.](\d{2})[/.](\d{4}|\d{2})\b/);
    if (m) candidate = `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2]}-${m[1]}`;
  }
  return /^20\d{2}-\d{2}-\d{2}$/.test(candidate) &&
    Number.isFinite(Date.parse(candidate)) &&
    new Date(candidate).toISOString().slice(0, 10) === candidate
    ? candidate
    : "";
}
const clean = (value: string, max = 140) => value.replace(/\s+/g, " ").trim().slice(0, max);
const absolute = (value: string | undefined, base: string) => {
  if (!value) return "";
  try {
    return publicHttpsUrl(new URL(value, base).href) || "";
  } catch {
    return "";
  }
};
export function catalogFromHtml(html: string, pageUrl: string) {
  const $ = load(html);
  $("script,style,noscript").remove();
  const rows: CatalogAlbum[] = [];
  $("a[href]").each((_, node) => {
    const a = $(node),
      href = absolute(a.attr("href"), pageUrl);
    if (!albumIdentity(href) || new URL(href).hostname !== new URL(pageUrl).hostname) return;
    const fotop = a.hasClass("a-card-evento-home-busca"),
      banlek = /^\/album\//.test(new URL(href).pathname);
    if (!fotop && !banlek) return;
    const title = clean(
      fotop
        ? a.find(".card-titulo-evento").first().text()
        : a.find("h3").first().text() || a.find("img").first().attr("alt") || "",
    );
    if (!title) return;
    const paragraphs = a
      .find("p")
      .toArray()
      .map((p) => clean($(p).text(), 200));
    const eventDate = catalogDate(
      fotop ? a.find(".card-data-evento").text() : paragraphs.find((p) => catalogDate(p)) || "",
    );
    const city = clean(
        fotop ? a.find(".card-cid-evento").text() : paragraphs.find((p) => !catalogDate(p)) || "",
        100,
      ),
      category = clean(
        fotop
          ? a.find(".img-categoria-evt [title]").attr("title") || ""
          : a.find("span").last().text(),
        80,
      );
    const coverUrl = absolute(a.find("img").first().attr("src"), pageUrl);
    const active = fotop && a.closest(".card-evt-busca").hasClass("card-evento-destaque-ativo");
    rows.push({
      title,
      eventDate,
      city,
      category,
      coverUrl,
      externalUrl: href,
      availability: active ? "available" : "unknown",
      availableAt: null,
    });
  });
  const albums = [...new Map(rows.map((row) => [albumIdentity(row.externalUrl), row])).values()];
  const all = $("a[href]")
    .filter((_, n) => {
      const href = absolute($(n).attr("href"), pageUrl);
      return (
        !!href &&
        new URL(href).origin === new URL(pageUrl).origin &&
        new URL(href).pathname === "/" &&
        new URL(href).searchParams.get("status") === "ativo"
      );
    })
    .first()
    .attr("href");
  const allUrl = all ? absolute(all, pageUrl) : "";
  return {
    albums,
    allUrl: allUrl && new URL(allUrl).origin === new URL(pageUrl).origin ? allUrl : null,
    hasMore: $(".btn-mais-eventos").length > 0 || $("a[rel=next]").length > 0,
  };
}
export function albumFromHtml(html: string, url: string): CatalogAlbum | null {
  if (!albumIdentity(url)) return null;
  const $ = load(html);
  $("script,style,noscript").remove();
  const fotop = platformFor(url) === "Fotop";
  const heading = clean(
    fotop
      ? $(".nome-evento-interna>a")
          .first()
          .text()
          .replace(/^Fotos\s+/i, "")
      : $("h1").first().text(),
  );
  const metaTitle = $('meta[property="og:title"]').attr("content") || $("title").text();
  const title = heading || clean(metaTitle);
  if (!title) return null;
  const eventDate = catalogDate(
    fotop
      ? $(".data-local-evento-interna .data-evento").text()
      : $("h6")
          .toArray()
          .map((n) => $(n).text())
          .find((t) => catalogDate(t)) || "",
  );
  const city = clean(
    fotop ? $(".data-local-evento-interna .local-evento").text() : $("h6").first().text(),
    100,
  );
  const coverUrl = absolute(
    $('meta[property="og:image"]').attr("content") || $("meta[name=thumbnail]").attr("content"),
    url,
  );
  const count = $(".data-local-evento-interna .itens-evento")
    .text()
    .match(/([\d.,]+)\s+fotos\b/i)?.[1];
  const available = fotop && !!count && Number(count.replace(/[.,]/g, "")) > 0;
  return {
    title,
    eventDate,
    city,
    category: "",
    coverUrl,
    externalUrl: url,
    availability: available ? "available" : "unknown",
    availableAt: null,
  };
}
export function validateCatalogAlbum(value: unknown): CatalogAlbum | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>,
    fields: Record<string, string> = {};
  for (const [key, max] of [
    ["title", 140],
    ["city", 100],
    ["category", 80],
    ["eventDate", 10],
  ] as const) {
    if (
      typeof row[key] !== "string" ||
      row[key].length > max ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(row[key])
    )
      return null;
    fields[key] = row[key].trim();
  }
  const externalUrl = catalogUrl(row.externalUrl),
    coverUrl = row.coverUrl === "" ? "" : publicHttpsUrl(row.coverUrl);
  if (
    !fields.title ||
    !catalogDate(fields.eventDate) ||
    !externalUrl ||
    !albumIdentity(externalUrl) ||
    coverUrl === null
  )
    return null;
  const availability = row.availability ?? "unknown";
  if (!["available", "pending", "unknown"].includes(String(availability))) return null;
  const availableAt =
    row.availableAt === null || row.availableAt === undefined || row.availableAt === ""
      ? null
      : typeof row.availableAt === "string" &&
          /^\d{4}-\d{2}-\d{2}T/.test(row.availableAt) &&
          Number.isFinite(Date.parse(row.availableAt))
        ? new Date(row.availableAt).toISOString()
        : undefined;
  if (availableAt === undefined || (availability !== "pending" && availableAt !== null))
    return null;
  return {
    title: fields.title,
    eventDate: fields.eventDate,
    city: fields.city,
    category: fields.category,
    externalUrl,
    coverUrl,
    availability: availability as AlbumAvailability,
    availableAt,
  };
}
export function fotopPageAlbums(value: unknown, base: string): CatalogAlbum[] {
  if (!Array.isArray(value)) throw new CatalogError("A plataforma retornou uma página inválida.");
  return value.slice(0, 100).flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const id = String(row.id_produtos_eventos || "");
    const externalUrl = absolute(typeof row.url === "string" ? row.url : "", base);
    if (
      !/^\d+$/.test(id) ||
      albumIdentity(externalUrl) !== `fotop:${id}` ||
      new URL(externalUrl).origin !== new URL(base).origin
    )
      return [];
    const title = clean(String(row.nome || "")),
      eventDate = catalogDate(row.data);
    if (!title || !eventDate) return [];
    const coverUrl =
      String(row.tem_foto_evento) === "1"
        ? `https://photos.fotop.com/fotos/imagens/produtos_eventos/foto_${id}_g.jpg`
        : "";
    return [
      {
        title,
        eventDate,
        city: clean(
          [row.cidade, row.estado].filter((v) => typeof v === "string" && v.trim()).join(", "),
          100,
        ),
        category: "",
        externalUrl,
        coverUrl,
        availability: Number(row.qtd_fotos) > 0 ? ("available" as const) : ("unknown" as const),
        availableAt: null,
      },
    ];
  });
}
async function publicResponse(url: string, deadline = Date.now() + 30000) {
  let target = url;
  for (let i = 0; i < 4; i++) {
    const addresses = await lookup(new URL(target).hostname, { all: true });
    if (!addresses.length || addresses.some((row) => !publicAddress(row.address)))
      throw new CatalogError("Endereço indisponível para consulta.");
    const remaining = deadline - Date.now();
    if (remaining <= 0)
      throw new CatalogError(
        "A consulta demorou demais. Importe os álbuns já encontrados ou tente novamente.",
      );
    const response = await fetch(target, {
      redirect: "manual",
      signal: AbortSignal.timeout(Math.max(1, Math.min(12000, remaining))),
      headers: { accept: "text/html, application/json", "user-agent": "AlphaSetCatalog/1.0" },
    });
    if (response.status >= 300 && response.status < 400) {
      const next = response.headers.get("location");
      await response.body?.cancel();
      const valid = next && catalogUrl(new URL(next, target).href);
      if (!valid) break;
      target = valid;
      continue;
    }
    if (response.status !== 200) {
      await response.body?.cancel();
      if (response.status === 202 || response.status === 403 || response.status === 429)
        throw new CatalogError(
          "A plataforma bloqueou a consulta automática. Use o catálogo coletado no navegador ou cadastre este álbum manualmente.",
          "browser_required",
        );
      throw new CatalogError(
        "A plataforma não disponibilizou esta página. Confira o link público.",
        "unavailable",
      );
    }
    const reader = response.body?.getReader();
    if (!reader) break;
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 2_000_000)
          throw new CatalogError("Catálogo muito grande. Importe uma página por vez.");
        chunks.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    return {
      body: Buffer.concat(chunks).toString("utf8"),
      url: target,
      type: response.headers.get("content-type") || "",
    };
  }
  throw new CatalogError("Não foi possível ler este link público.");
}
export async function previewCatalog(input: unknown, readPage = publicResponse) {
  let url = catalogUrl(input);
  if (!url)
    throw new CatalogError(
      "Use o link público da loja ou do álbum. Links de dashboard exigem login e não são links de venda.",
    );
  // Fotop localizes dates by request location; the public language selector uses lang=br.
  if (platformFor(url) === "Fotop") {
    const localized = new URL(url);
    localized.searchParams.set("lang", "br");
    url = localized.href;
  }
  const deadline = Date.now() + 30000;
  const response = await readPage(url, deadline);
  if (!response.type.includes("text/html"))
    throw new CatalogError("Este link não é uma página pública de álbuns.");
  if (albumIdentity(response.url)) {
    const album = albumFromHtml(response.body, response.url);
    if (!album)
      throw new CatalogError(
        "Não foi possível identificar este álbum. Preencha os dados manualmente.",
      );
    return {
      sourceUrl: response.url,
      albums: [album],
      hasMore: false,
      warnings: album.eventDate ? [] : ["Confira a data do evento antes de importar."],
    };
  }
  let parsed = catalogFromHtml(response.body, response.url),
    sourceUrl = response.url,
    sourceHtml = response.body;
  if (parsed.allUrl && parsed.allUrl !== sourceUrl) {
    const allUrl = new URL(parsed.allUrl);
    if (platformFor(allUrl.href) === "Fotop") allUrl.searchParams.set("lang", "br");
    const all = await readPage(allUrl.href, deadline);
    parsed = catalogFromHtml(all.body, all.url);
    sourceUrl = all.url;
    sourceHtml = all.body;
  }
  if (!parsed.albums.length)
    throw new CatalogError(
      "A página não forneceu álbuns no HTML. Use o catálogo coletado no navegador.",
      "browser_required",
    );
  const warnings: string[] = [];
  // Only the public pagination route advertised by Fotop's catalog is followed.
  if (
    platformFor(sourceUrl) === "Fotop" &&
    parsed.hasMore &&
    sourceHtml.includes("/fotos/eventos/busca-eventos/") &&
    new URL(sourceUrl).searchParams.get("status") === "ativo"
  ) {
    for (let page = 1; page <= 10; page++) {
      try {
        const next = new URL("/fotos/eventos/busca-eventos/", sourceUrl);
        next.searchParams.set("pag", String(page));
        next.searchParams.set("status", "ativo");
        const response = await readPage(next.href, deadline);
        if (!response.type.includes("json"))
          throw new CatalogError("A plataforma não forneceu a próxima página.");
        const raw: unknown = JSON.parse(response.body),
          rows = fotopPageAlbums(raw, sourceUrl);
        if (page === 1) parsed.albums = [];
        const existing = new Set(parsed.albums.map((row) => albumIdentity(row.externalUrl)));
        const fresh = rows.filter((row) => !existing.has(albumIdentity(row.externalUrl)));
        parsed.albums.push(...fresh);
        if (!Array.isArray(raw) || raw.length < 40 || !fresh.length) {
          parsed.hasMore = false;
          break;
        }
        if (parsed.albums.length >= 500) break;
      } catch {
        warnings.push(
          "Não foi possível concluir todas as páginas. Importe os álbuns encontrados e repita depois.",
        );
        break;
      }
    }
  }
  return {
    sourceUrl,
    albums: parsed.albums.slice(0, 500),
    hasMore: parsed.hasMore,
    warnings: [
      ...warnings,
      ...(parsed.hasMore
        ? [
            "Esta página pode ter mais álbuns. A prévia mostra apenas os itens que a plataforma retornou.",
          ]
        : []),
      "Confira os dados e a disponibilidade antes de importar.",
    ],
  };
}
