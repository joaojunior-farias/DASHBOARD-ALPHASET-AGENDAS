import { previewEnabled } from "../../shared/environment/environment.js";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "../../infrastructure/database/index.js";
import {
  siteAssets,
  siteCalendarEvents,
  siteConfiguration,
  siteEntries,
  siteVideoAssets,
} from "../../infrastructure/database/schema.js";
import { uuidPattern } from "../agenda/agenda.model.js";
import { adminCookie, validAdminSession } from "../../shared/auth/admin-session.js";
import { acceptsJson, requestSite } from "../../shared/http/request-context.js";
import { readCookie } from "../../shared/http/cookies.js";
import {
  defaultSiteSettings,
  effectiveSiteSettings,
  sportsSitePublished,
  parseVisualItems,
  platformFor,
  publicHttpsUrl,
} from "./site.model.js";
import { siteVideoId } from "./media/video.model.js";
import { instagramFeed } from "../../integrations/instagram/instagram.service.js";
import { calendarMutation, siteCalendarData } from "./calendar/calendar.service.js";
import {
  previewCatalog,
  CatalogError,
  albumIdentity,
} from "../../integrations/album-platforms/catalog.service.js";
import { updateAlbumsInBulk } from "./albums/album-bulk.service.js";
import { saveCatalog } from "./catalog/catalog.service.js";
import { previewEventLink } from "../../integrations/album-platforms/link-preview.service.js";

const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const text = (value: unknown, max: number) =>
  typeof value === "string" &&
  value.length <= max &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
    ? value.trim()
    : null;
export async function GET(request: Request) {
  const site = requestSite(request.headers);
  if (!site || site.kind === "agenda") return json({ error: "Página indisponível." }, 404);
  const admin = site.kind === "dashboard";
  if (admin && !(await validAdminSession(readCookie(request, adminCookie), "site")))
    return json({ error: "Entre no painel para continuar." }, 401);
  const db = getDb();
  const [configuration] = await db
    .select()
    .from(siteConfiguration)
    .where(eq(siteConfiguration.id, "main"));
  const rows = await db
    .select()
    .from(siteEntries)
    .where(admin ? undefined : eq(siteEntries.published, true))
    .orderBy(
      desc(siteEntries.featured),
      asc(siteEntries.sortOrder),
      desc(siteEntries.eventDate),
      asc(siteEntries.id),
    );
  const sportsAvailable = previewEnabled() || sportsSitePublished(configuration?.content);
  const settings = effectiveSiteSettings(configuration?.content, !admin && !sportsAvailable);
  return json({
    settings,
    ...(admin || sportsAvailable
      ? { instagram: await instagramFeed(), calendarEvents: await siteCalendarData(!admin) }
      : {}),
    version: configuration?.version ?? 0,
    siteUrl: process.env.SITE_URL || "https://alphasetstudio.com.br",
    entries: rows.map(({ createdAt, ...entry }) => ({
      ...entry,
      platform: platformFor(entry.externalUrl),
      coverUrl: entry.coverAssetId
        ? `/api/site/imagem?id=${entry.coverAssetId}`
        : entry.coverRemoteUrl,
    })),
  });
}
export async function POST(request: Request) {
  const site = requestSite(request.headers);
  if (site?.kind !== "dashboard") return json({ error: "Página indisponível." }, 404);
  if (!(await validAdminSession(readCookie(request, adminCookie), "site")))
    return json({ error: "Entre no painel para continuar." }, 401);
  if (!acceptsJson(request.headers, site.origin))
    return json({ error: "Solicitação inválida." }, 403);
  const raw = await request.text();
  if (Buffer.byteLength(raw) > 3_000_000) return json({ error: "Imagem muito grande." }, 413);
  let input: Record<string, unknown>;
  try {
    input = JSON.parse(raw);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error();
  } catch {
    return json({ error: "Dados inválidos." }, 400);
  }
  const db = getDb();
  if (
    typeof input.action === "string" &&
    ["calendar-save", "calendar-remove", "calendar-feature", "calendar-artwork"].includes(
      input.action,
    )
  )
    return calendarMutation(input);
  if (input.action === "album-bulk-update") return updateAlbumsInBulk(input);
  if (input.action === "catalog-save") return saveCatalog(input);
  if (input.action === "catalog-preview") {
    try {
      return json(await previewCatalog(input.url));
    } catch (error) {
      return json(
        {
          error:
            error instanceof CatalogError
              ? error.message
              : "Não foi possível consultar a plataforma. Tente novamente ou cadastre manualmente.",
          code: error instanceof CatalogError ? error.code : "unavailable",
        },
        422,
      );
    }
  }
  if (input.action === "preview") {
    try {
      return json(await previewEventLink(input.url));
    } catch (error) {
      return json(
        {
          error:
            error instanceof CatalogError
              ? error.message
              : "Não foi possível buscar os dados. Envie uma imagem manualmente ou confira o link público.",
        },
        422,
      );
    }
  }
  if (input.action === "asset") {
    const asset = decodeImage(input.image);
    if (!asset)
      return json(
        { error: "Envie uma imagem JPG, PNG ou WebP válida de até 2 MB após otimização." },
        400,
      );
    await db.insert(siteAssets).values(asset);
    return json({ url: `/api/site/imagem?id=${asset.id}` }, 201);
  }
  if (input.action === "settings") {
    if (
      !Number.isInteger(input.version) ||
      Number(input.version) < 0 ||
      !input.settings ||
      typeof input.settings !== "object"
    )
      return json({ error: "Recarregue as configurações." }, 400);
    const [stored] = await db
      .select()
      .from(siteConfiguration)
      .where(eq(siteConfiguration.id, "main"));
    const previous: Record<string, string> = { ...defaultSiteSettings, ...stored?.content };
    const settings: Record<string, string> = {};
    const collections = ["sportsBannerItems", "sportsWorkItems", "sportsInstagramItems"];
    const optionalLinks = ["sportsRegistrationUrl", "sportsArtworkUrl"];
    const optionalPhones = ["sportsWhatsapp", "studioWhatsapp"];
    const assetIds = new Set<string>();
    const videoIds = new Set<string>();
    for (const key of Object.keys(defaultSiteSettings)) {
      const supplied = (input.settings as Record<string, unknown>)[key];
      const value = text(
        supplied === undefined ? previous[key] : supplied,
        collections.includes(key) ? 20000 : key === "about" ? 2000 : 800,
      );
      if (value === null) return json({ error: "Confira os campos da apresentação." }, 400);
      if (collections.includes(key)) {
        const items = parseVisualItems(
          value,
          key === "sportsInstagramItems",
          key === "sportsWorkItems" ? 15 : 12,
          key === "sportsWorkItems",
        );
        if (!items)
          return json(
            {
              error:
                "Confira os títulos, imagens e links dos itens. No Instagram, use links de publicações ou Reels.",
            },
            400,
          );
        for (const item of items) {
          const match = item.imageUrl.match(/^\/api\/site\/imagem\?id=([a-f0-9-]{36})$/);
          if (match) assetIds.add(match[1]);
          const videoId = siteVideoId(item.imageUrl);
          if (videoId) videoIds.add(videoId);
        }
        settings[key] = JSON.stringify(items);
        continue;
      }
      if (key === "sportsDemoEvents" || key === "sportsPublished") {
        if (value !== "true" && value !== "false")
          return json(
            { error: "Confira as opções de publicação do site e de exemplos na prévia." },
            400,
          );
      } else if (optionalLinks.includes(key)) {
        if (value && !publicHttpsUrl(value))
          return json({ error: "Use links HTTPS válidos." }, 400);
      } else if (optionalPhones.includes(key)) {
        if (value && !/^\d{10,15}$/.test(value))
          return json({ error: "Informe o WhatsApp com DDI e DDD, somente números." }, 400);
      } else if (
        !value ||
        ((key.endsWith("Url") || key.endsWith("Instagram")) && !publicHttpsUrl(value)) ||
        (key === "whatsapp" && !/^\d{10,15}$/.test(value))
      )
        return json({ error: "Confira os textos, links HTTPS e WhatsApp com DDI e DDD." }, 400);
      settings[key] = value;
    }
    if (assetIds.size) {
      const assets = await db
        .select({ id: siteAssets.id })
        .from(siteAssets)
        .where(inArray(siteAssets.id, [...assetIds]));
      if (assets.length !== assetIds.size)
        return json({ error: "Uma imagem está indisponível. Envie novamente." }, 400);
    }
    if (videoIds.size) {
      const videos = await db
        .select({ id: siteVideoAssets.id })
        .from(siteVideoAssets)
        .where(inArray(siteVideoAssets.id, [...videoIds]));
      if (videos.length !== videoIds.size)
        return json({ error: "Um vídeo está indisponível. Envie novamente." }, 400);
    }
    const saved =
      input.version === 0
        ? await db
            .insert(siteConfiguration)
            .values({ id: "main", content: settings })
            .onConflictDoNothing()
            .returning()
        : await db
            .update(siteConfiguration)
            .set({ content: settings, version: sql`${siteConfiguration.version} + 1` })
            .where(
              and(
                eq(siteConfiguration.id, "main"),
                eq(siteConfiguration.version, Number(input.version)),
              ),
            )
            .returning();
    return saved.length
      ? json({ ok: true })
      : json({ error: "Outra pessoa alterou o site. Recarregue antes de salvar." }, 409);
  }
  if (
    typeof input.id !== "string" ||
    !uuidPattern.test(input.id) ||
    !Number.isInteger(input.version) ||
    Number(input.version) < 0
  )
    return json({ error: "Reabra o cadastro." }, 400);
  const id = input.id,
    version = Number(input.version);
  if (input.action === "remove") {
    const removed = await db
      .delete(siteEntries)
      .where(and(eq(siteEntries.id, id), eq(siteEntries.version, version)))
      .returning();
    return removed.length
      ? json({ ok: true })
      : json({ error: "Cadastro alterado ou indisponível. Recarregue a lista." }, 409);
  }
  if (input.action !== "save") return json({ error: "Ação inválida." }, 400);
  const title = text(input.title, 140),
    city = text(input.city, 100),
    category = text(input.category, 80);
  const externalUrl = publicHttpsUrl(input.externalUrl);
  const date = typeof input.eventDate === "string" ? input.eventDate : "";
  if (
    !title ||
    city === null ||
    category === null ||
    !externalUrl ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    (input.segment !== "sports" && input.segment !== "studio") ||
    typeof input.published !== "boolean" ||
    typeof input.featured !== "boolean"
  )
    return json({ error: "Confira título, segmento, data e link HTTPS da galeria." }, 400);
  const coverRemoteUrl = input.coverRemoteUrl === "" ? "" : publicHttpsUrl(input.coverRemoteUrl);
  const assetId =
    input.coverAssetId === null
      ? null
      : typeof input.coverAssetId === "string" && uuidPattern.test(input.coverAssetId)
        ? input.coverAssetId
        : undefined;
  if (
    coverRemoteUrl === null ||
    assetId === undefined ||
    !Number.isInteger(input.sortOrder) ||
    Math.abs(Number(input.sortOrder)) > 10000
  )
    return json({ error: "Confira a capa e a ordem de exibição." }, 400);
  let image: { id: string; mime: string; content: Buffer } | undefined;
  if (input.image !== undefined) {
    image = decodeImage(input.image) ?? undefined;
    if (!image) return json({ error: "Envie uma imagem válida de até 2 MB após otimização." }, 400);
  }
  if (
    assetId &&
    !(await db.select({ id: siteAssets.id }).from(siteAssets).where(eq(siteAssets.id, assetId)))
      .length
  )
    return json({ error: "Capa indisponível. Envie novamente." }, 400);
  return db.transaction(async (tx) => {
    if (input.segment === "sports")
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('site-album-catalog',0))`);
    // Serialize changes to this entry; stale edits must not upload orphaned covers.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"site:" + id}, 0))`);
    const [existing] = await tx.select().from(siteEntries).where(eq(siteEntries.id, id));
    if ((existing?.version ?? 0) !== version)
      return json({ error: "Cadastro alterado. Recarregue antes de salvar." }, 409);
    const availability =
      input.availability === undefined ? (existing?.availability ?? "unknown") : input.availability;
    const availableAt =
      input.availableAt === undefined
        ? (existing?.availableAt ?? null)
        : input.availableAt === null || input.availableAt === ""
          ? null
          : typeof input.availableAt === "string" &&
              /^\d{4}-\d{2}-\d{2}T/.test(input.availableAt) &&
              Number.isFinite(Date.parse(input.availableAt))
            ? new Date(input.availableAt)
            : undefined;
    if (
      !["available", "pending", "unknown"].includes(String(availability)) ||
      availableAt === undefined ||
      (availability !== "pending" && availableAt !== null)
    )
      return json({ error: "Confira a disponibilidade e o horário de liberação do álbum." }, 400);
    if (input.segment === "sports") {
      const key = albumIdentity(externalUrl);
      if (key) {
        const others = await tx
          .select({ id: siteEntries.id, externalUrl: siteEntries.externalUrl })
          .from(siteEntries)
          .where(eq(siteEntries.segment, "sports"));
        if (others.some((row) => row.id !== id && albumIdentity(row.externalUrl) === key))
          return json({ error: "Este álbum já está cadastrado. Edite o cadastro existente." }, 409);
      }
    }
    if (image) await tx.insert(siteAssets).values(image);
    const values = {
      title,
      city,
      category,
      externalUrl,
      eventDate: date,
      segment: input.segment as "sports" | "studio",
      published: input.published as boolean,
      availability: availability as "available" | "pending" | "unknown",
      availableAt,
      featured: input.featured as boolean,
      sortOrder: Number(input.sortOrder),
      coverRemoteUrl,
      coverAssetId: image?.id ?? assetId,
    };
    if (existing)
      await tx
        .update(siteEntries)
        .set({ ...values, version: version + 1 })
        .where(eq(siteEntries.id, id));
    else await tx.insert(siteEntries).values({ id, ...values });
    return json({ ok: true });
  });
}
export async function imageGET(request: Request) {
  const site = requestSite(request.headers),
    id = new URL(request.url).searchParams.get("id");
  if (!site || site.kind === "agenda" || !id || !uuidPattern.test(id))
    return new Response(null, { status: 404 });
  const admin =
    site.kind === "dashboard" &&
    (await validAdminSession(readCookie(request, adminCookie), "site"));
  let previewAsset = false;
  if (site.kind === "site") {
    const [stored] = await getDb()
      .select({ content: siteConfiguration.content })
      .from(siteConfiguration)
      .where(eq(siteConfiguration.id, "main"));
    if (previewEnabled() || sportsSitePublished(stored?.content)) {
      const settings = effectiveSiteSettings(stored?.content, false);
      previewAsset = ["sportsBannerItems", "sportsWorkItems", "sportsInstagramItems"].some(
        (key) => {
          try {
            const items = JSON.parse(settings[key as keyof typeof settings]);
            return (
              Array.isArray(items) &&
              items.some((item) => item.imageUrl === `/api/site/imagem?id=${id}`)
            );
          } catch {
            return false;
          }
        },
      );
      if (!previewAsset) {
        previewAsset = Boolean(
          (
            await getDb()
              .select({ id: siteCalendarEvents.id })
              .from(siteCalendarEvents)
              .where(
                and(
                  eq(siteCalendarEvents.published, true),
                  or(
                    eq(siteCalendarEvents.coverAssetId, id),
                    eq(siteCalendarEvents.storyAssetId, id),
                    eq(siteCalendarEvents.feedAssetId, id),
                  ),
                ),
              )
              .limit(1)
          ).length,
        );
      }
    }
  }
  if (
    !admin &&
    !previewAsset &&
    !(
      await getDb()
        .select({ id: siteEntries.id })
        .from(siteEntries)
        .where(and(eq(siteEntries.coverAssetId, id), eq(siteEntries.published, true)))
        .limit(1)
    ).length
  )
    return new Response(null, { status: 404 });
  const [asset] = await getDb().select().from(siteAssets).where(eq(siteAssets.id, id));
  return asset
    ? new Response(new Uint8Array(asset.content), {
        headers: {
          "Content-Type": asset.mime,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : new Response(null, { status: 404 });
}

function decodeImage(value: unknown): { id: string; mime: string; content: Buffer } | null {
  const match =
    typeof value === "string" &&
    value.match(/^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) return null;
  const content = Buffer.from(match[2], "base64"),
    mime = "image/" + match[1];
  const valid =
    mime === "image/jpeg"
      ? content.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
      : mime === "image/png"
        ? content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : content.subarray(0, 4).toString() === "RIFF" &&
          content.subarray(8, 12).toString() === "WEBP";
  return valid && content.length >= 12 && content.length <= 2097152
    ? { id: randomUUID(), mime, content }
    : null;
}
