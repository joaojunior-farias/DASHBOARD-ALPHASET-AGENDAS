import { previewEnabled } from "../../../shared/environment/environment.js";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { uuidPattern } from "../../agenda/agenda.model.js";
import { getDb } from "../../../infrastructure/database/index.js";
import { siteConfiguration, siteVideoAssets } from "../../../infrastructure/database/schema.js";
import { adminCookie, validAdminSession } from "../../../shared/auth/admin-session.js";
import { requestSite } from "../../../shared/http/request-context.js";
import { readCookie } from "../../../shared/http/cookies.js";
import { rateLimit } from "../../../shared/security/security.service.js";
import { effectiveSiteSettings, parseVisualItems, sportsSitePublished } from "../site.model.js";
import { maxSiteVideoBytes, siteVideoId, validVideoFile, videoByteRange } from "./video.model.js";

const json = (error: string, status: number) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  const site = requestSite(request.headers);
  if (site?.kind !== "dashboard") return json("Página indisponível.", 404);
  const session = readCookie(request, adminCookie);
  if (!(await validAdminSession(session, "site")))
    return json("Entre no painel para continuar.", 401);
  if (
    request.headers.get("origin") !== site.origin.origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return json("Solicitação inválida.", 403);
  const mime = request.headers.get("content-type")?.split(";")[0].trim() || "";
  if (!["video/mp4", "video/webm"].includes(mime)) return json("Envie um vídeo MP4 ou WebM.", 415);
  if (Number(request.headers.get("content-length")) > maxSiteVideoBytes)
    return json("O vídeo deve ter até 100 MB.", 413);
  if (!(await rateLimit("site-video-upload", session || "", 30, 3600)))
    return json("Muitos envios. Aguarde antes de tentar novamente.", 429);
  if (!request.body) return json("Escolha um vídeo para enviar.", 400);
  const reader = request.body.getReader(),
    chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxSiteVideoBytes) {
        await reader.cancel();
        return json("O vídeo deve ter até 100 MB.", 413);
      }
      chunks.push(value);
    }
  } catch {
    return json("O envio foi interrompido. Tente novamente.", 400);
  } finally {
    reader.releaseLock();
  }
  const content = Buffer.concat(chunks, length);
  if (!validVideoFile(content, mime))
    return json("Arquivo inválido. Exporte o vídeo em MP4 ou WebM e tente novamente.", 400);
  const id = randomUUID();
  await getDb().insert(siteVideoAssets).values({ id, mime, content });
  return Response.json(
    { url: `/api/site/video?id=${id}` },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function GET(request: Request) {
  const site = requestSite(request.headers),
    id = new URL(request.url).searchParams.get("id");
  if (!site || site.kind === "agenda" || !id || !uuidPattern.test(id))
    return new Response(null, { status: 404 });
  const db = getDb();
  if (site.kind === "dashboard") {
    if (!(await validAdminSession(readCookie(request, adminCookie), "site")))
      return new Response(null, { status: 404 });
  } else {
    const [stored] = await db
      .select({ content: siteConfiguration.content })
      .from(siteConfiguration)
      .where(eq(siteConfiguration.id, "main"));
    const settings = effectiveSiteSettings(
      stored?.content,
      !previewEnabled() && !sportsSitePublished(stored?.content),
    );
    if (
      !parseVisualItems(settings.sportsWorkItems, false, 15, true)?.some(
        (item) => siteVideoId(item.imageUrl) === id,
      )
    )
      return new Response(null, { status: 404 });
  }
  const [asset] = await db
    .select({
      mime: siteVideoAssets.mime,
      size: sql<number>`octet_length(${siteVideoAssets.content})`,
    })
    .from(siteVideoAssets)
    .where(eq(siteVideoAssets.id, id));
  if (!asset) return new Response(null, { status: 404 });
  const requested = request.headers.get("range"),
    range = videoByteRange(requested, asset.size);
  const headers = new Headers({
    "Content-Type": asset.mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (!range) {
    headers.set("Content-Range", `bytes */${asset.size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Length", String(range.end - range.start + 1));
  if (requested) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${asset.size}`);
  let offset = range.start,
    cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const count = Math.min(1_048_576, range.end - offset + 1);
        const [chunk] = await db
          .select({
            content: sql<Buffer>`substring(${siteVideoAssets.content} from ${offset + 1}::int for ${count}::int)`,
          })
          .from(siteVideoAssets)
          .where(eq(siteVideoAssets.id, id));
        if (cancelled) return;
        if (!chunk?.content.length) {
          controller.error(new Error("Vídeo indisponível."));
          return;
        }
        offset += chunk.content.length;
        controller.enqueue(new Uint8Array(chunk.content));
        if (offset > range.end) controller.close();
      } catch (cause) {
        if (!cancelled) controller.error(cause);
      }
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(body, { status: requested ? 206 : 200, headers });
}
