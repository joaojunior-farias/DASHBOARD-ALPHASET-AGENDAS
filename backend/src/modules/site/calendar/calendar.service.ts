import { and, asc, eq, gte, ne, sql } from "drizzle-orm";
import { getDb } from "../../../infrastructure/database/index.js";
import { siteAssets, siteCalendarEvents } from "../../../infrastructure/database/schema.js";
import { uuidPattern } from "../../agenda/agenda.model.js";
import { todayInBelem } from "../../../shared/dates/event-dates.js";
import { calendarValues } from "./calendar.model.js";
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const assetUrl = (id: string | null) => (id ? `/api/site/imagem?id=${id}` : "");
export async function siteCalendarData(publicOnly = false) {
  const rows = await getDb()
    .select()
    .from(siteCalendarEvents)
    .where(
      publicOnly
        ? and(
            eq(siteCalendarEvents.published, true),
            gte(siteCalendarEvents.eventDate, todayInBelem()),
          )
        : undefined,
    )
    .orderBy(
      asc(siteCalendarEvents.eventDate),
      asc(siteCalendarEvents.startTime),
      asc(siteCalendarEvents.id),
    );
  return rows.map(({ createdAt, ...event }) => ({
    ...event,
    coverUrl: assetUrl(event.coverAssetId) || event.coverRemoteUrl,
    storyUrl: assetUrl(event.storyAssetId),
    feedUrl: assetUrl(event.feedAssetId),
  }));
}
// Called only after site.POST has checked dashboard domain, session, permission and origin.
export async function calendarMutation(input: Record<string, unknown>) {
  if (
    typeof input.id !== "string" ||
    !uuidPattern.test(input.id) ||
    !Number.isInteger(input.version) ||
    Number(input.version) < 0
  )
    return json({ error: "Reabra o evento para continuar." }, 400);
  const id = input.id,
    version = Number(input.version),
    db = getDb();
  return db.transaction(async (tx) => {
    // All calendar writes share a lock so concurrent highlights cannot exceed four.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('site-calendar',0))`);
    const [existing] = await tx
      .select()
      .from(siteCalendarEvents)
      .where(eq(siteCalendarEvents.id, id));
    if ((existing?.version ?? 0) !== version || (!existing && input.action !== "calendar-save"))
      return json({ error: "Evento alterado ou indisponível. Recarregue antes de salvar." }, 409);
    if (input.action === "calendar-remove") {
      await tx.delete(siteCalendarEvents).where(eq(siteCalendarEvents.id, id));
      return json({ ok: true });
    }
    if (input.action === "calendar-feature") {
      if (typeof input.featured !== "boolean")
        return json({ error: "Escolha se deseja destacar o evento." }, 400);
      if (input.featured && (!existing!.published || existing!.eventDate < todayInBelem()))
        return json(
          { error: "Publique um evento de hoje ou de uma data futura para destacá-lo." },
          400,
        );
      if (input.featured) {
        const chosen = await tx
          .select({ id: siteCalendarEvents.id })
          .from(siteCalendarEvents)
          .where(
            and(
              eq(siteCalendarEvents.featured, true),
              eq(siteCalendarEvents.published, true),
              gte(siteCalendarEvents.eventDate, todayInBelem()),
              ne(siteCalendarEvents.id, id),
            ),
          );
        if (chosen.length >= 4)
          return json(
            { error: "Você já escolheu quatro destaques. Retire um antes de escolher outro." },
            400,
          );
      }
      await tx
        .update(siteCalendarEvents)
        .set({ featured: input.featured, version: version + 1 })
        .where(eq(siteCalendarEvents.id, id));
      return json({ ok: true });
    }
    if (input.action === "calendar-artwork") {
      if (typeof input.artworkEnabled !== "boolean")
        return json({ error: "Confira a disponibilidade do Eu Vou." }, 400);
      const ids: { storyAssetId: string | null; feedAssetId: string | null } = {
        storyAssetId: null,
        feedAssetId: null,
      };
      for (const key of ["storyAssetId", "feedAssetId"] as const) {
        const assetId = input[key];
        if (assetId !== null && (typeof assetId !== "string" || !uuidPattern.test(assetId)))
          return json({ error: "Reenvie a moldura em PNG." }, 400);
        if (assetId) {
          const [asset] = await tx.select().from(siteAssets).where(eq(siteAssets.id, assetId));
          const width = 1080,
            height = key === "storyAssetId" ? 1920 : 1350;
          if (
            !asset ||
            asset.mime !== "image/png" ||
            asset.content.length < 24 ||
            asset.content.readUInt32BE(16) !== width ||
            asset.content.readUInt32BE(20) !== height
          )
            return json(
              {
                error: `Use PNG de ${width} × ${height} para ${key === "storyAssetId" ? "Stories" : "Feed"}.`,
              },
              400,
            );
          ids[key] = assetId;
        }
      }
      await tx
        .update(siteCalendarEvents)
        .set({ ...ids, artworkEnabled: input.artworkEnabled, version: version + 1 })
        .where(eq(siteCalendarEvents.id, id));
      return json({ ok: true });
    }
    if (input.action !== "calendar-save") return json({ error: "Ação inválida." }, 400);
    // Clientes anteriores podem salvar sem conhecer os campos novos, preservando seus valores.
    const values = calendarValues({
      kitPriceCents: existing?.kitPriceCents ?? null,
      organizer: existing?.organizer ?? "",
      registrationStatus: existing?.registrationStatus ?? "open",
      ...input,
    });
    if (!values)
      return json(
        {
          error:
            "Confira os dados do evento, o valor do kit e o status das inscrições. Inscrições abertas exigem WhatsApp com DDI e DDD.",
        },
        400,
      );
    if (
      values.coverAssetId &&
      !(
        await tx
          .select({ id: siteAssets.id })
          .from(siteAssets)
          .where(eq(siteAssets.id, values.coverAssetId))
      ).length
    )
      return json({ error: "Capa indisponível. Envie novamente." }, 400);
    const featured =
      values.published && values.eventDate >= todayInBelem()
        ? (existing?.featured ?? false)
        : false;
    if (featured) {
      const chosen = await tx
        .select({ id: siteCalendarEvents.id })
        .from(siteCalendarEvents)
        .where(
          and(
            eq(siteCalendarEvents.featured, true),
            eq(siteCalendarEvents.published, true),
            gte(siteCalendarEvents.eventDate, todayInBelem()),
            ne(siteCalendarEvents.id, id),
          ),
        );
      if (chosen.length >= 4)
        return json(
          {
            error: "Você já escolheu quatro destaques. Retire um antes de reagendar este destaque.",
          },
          400,
        );
    }
    if (existing)
      await tx
        .update(siteCalendarEvents)
        .set({ ...values, featured, version: version + 1 })
        .where(eq(siteCalendarEvents.id, id));
    else await tx.insert(siteCalendarEvents).values({ id, ...values, featured: false });
    return json({ ok: true });
  });
}
