import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getDb } from "../../../infrastructure/database/index.js";
import { siteEntries } from "../../../infrastructure/database/schema.js";
import {
  albumIdentity,
  validateCatalogAlbum,
} from "../../../integrations/album-platforms/catalog.service.js";
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
export async function saveCatalog(input: Record<string, unknown>) {
  if (
    !Array.isArray(input.albums) ||
    input.albums.length < 1 ||
    input.albums.length > 100 ||
    typeof input.published !== "boolean"
  )
    return json({ error: "Selecione de 1 a 100 álbuns por importação." }, 400);
  const rows = input.albums.map(validateCatalogAlbum);
  if (rows.some((row) => !row))
    return json(
      {
        error:
          "Confira título, data, link público, capa e disponibilidade dos álbuns selecionados.",
      },
      400,
    );
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('site-album-catalog',0))`);
    const existing = await tx
      .select({ externalUrl: siteEntries.externalUrl })
      .from(siteEntries)
      .where(eq(siteEntries.segment, "sports"));
    const identities = new Set(existing.map((row) => albumIdentity(row.externalUrl)));
    let imported = 0,
      skipped = 0;
    for (const row of rows) {
      if (!row) continue;
      const identity = albumIdentity(row.externalUrl);
      if (identities.has(identity)) {
        skipped++;
        continue;
      }
      identities.add(identity);
      await tx.insert(siteEntries).values({
        id: randomUUID(),
        segment: "sports",
        title: row.title,
        eventDate: row.eventDate,
        city: row.city,
        category: row.category,
        externalUrl: row.externalUrl,
        coverRemoteUrl: row.coverUrl,
        coverAssetId: null,
        published: input.published as boolean,
        featured: false,
        sortOrder: 0,
        availability: row.availability,
        availableAt: row.availableAt ? new Date(row.availableAt) : null,
      });
      imported++;
    }
    return json({ ok: true, imported, skipped });
  });
}
