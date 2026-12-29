import { eq } from "drizzle-orm";
import { getDb } from "../../../infrastructure/database/index.js";
import {
  siteAssets,
  siteCalendarEvents,
  siteConfiguration,
} from "../../../infrastructure/database/schema.js";
import { uuidPattern } from "../../agenda/agenda.model.js";
import { adminCookie, validAdminSession } from "../../../shared/auth/admin-session.js";
import { readCookie } from "../../../shared/http/cookies.js";
import { requestSite } from "../../../shared/http/request-context.js";
import { previewEnabled } from "../../../shared/environment/environment.js";
import { todayInBelem } from "../../../shared/dates/event-dates.js";
import { sportsSitePublished } from "../site.model.js";
import { fetchRemotePoster, posterFilename, posterMime } from "./calendar-poster.service.js";
export async function GET(request: Request) {
  const site = requestSite(request.headers),
    id = new URL(request.url).searchParams.get("id");
  const unavailable = () =>
    new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!site || site.kind === "agenda" || !id || !uuidPattern.test(id)) return unavailable();
  const admin =
    site.kind === "dashboard" &&
    (await validAdminSession(readCookie(request, adminCookie), "site"));
  if (site.kind === "dashboard" && !admin) return unavailable();
  if (!admin && !previewEnabled()) {
    const [configuration] = await getDb()
      .select({ content: siteConfiguration.content })
      .from(siteConfiguration)
      .where(eq(siteConfiguration.id, "main"));
    if (!sportsSitePublished(configuration?.content)) return unavailable();
  }
  const [event] = await getDb()
    .select()
    .from(siteCalendarEvents)
    .where(eq(siteCalendarEvents.id, id));
  if (!event || (!admin && (!event.published || event.eventDate < todayInBelem())))
    return unavailable();
  try {
    let content: Buffer | undefined;
    if (event.coverAssetId) {
      const [asset] = await getDb()
        .select({ content: siteAssets.content })
        .from(siteAssets)
        .where(eq(siteAssets.id, event.coverAssetId));
      content = asset?.content;
    } else if (event.coverRemoteUrl) content = await fetchRemotePoster(event.coverRemoteUrl);
    const mime = content && posterMime(content);
    if (!content || !mime) return unavailable();
    return new Response(new Uint8Array(content), {
      headers: {
        "Content-Type": mime,
        "Content-Length": String(content.length),
        "Content-Disposition": `attachment; filename="${posterFilename(event.title, mime)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json(
      { error: "Não foi possível baixar o cartaz. Tente novamente." },
      { status: 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
