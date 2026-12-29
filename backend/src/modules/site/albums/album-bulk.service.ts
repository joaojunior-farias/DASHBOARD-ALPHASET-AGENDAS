import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "../../../infrastructure/database/index.js";
import { siteEntries } from "../../../infrastructure/database/schema.js";
import { uuidPattern } from "../../agenda/agenda.model.js";
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });

export async function updateAlbumsInBulk(input: Record<string, unknown>) {
  if (
    input.segment !== "sports" ||
    !Array.isArray(input.entries) ||
    !input.entries.length ||
    input.entries.length > 1000
  )
    return json({ error: "Selecione de 1 a 1.000 álbuns do Esporte." }, 400);
  const entries: { id: string; version: number }[] = [];
  for (const row of input.entries) {
    if (
      !row ||
      typeof row !== "object" ||
      Array.isArray(row) ||
      typeof row.id !== "string" ||
      !uuidPattern.test(row.id) ||
      !Number.isInteger(row.version) ||
      row.version < 1
    )
      return json({ error: "Seleção inválida. Recarregue a lista e selecione novamente." }, 400);
    entries.push({ id: row.id, version: row.version });
  }
  const ids = entries.map((row) => row.id).sort();
  if (new Set(ids).size !== ids.length)
    return json({ error: "A seleção contém álbuns repetidos." }, 400);
  if (
    (input.published !== undefined && typeof input.published !== "boolean") ||
    (input.availability !== undefined &&
      (typeof input.availability !== "string" ||
        !["available", "pending", "unknown"].includes(input.availability))) ||
    (input.published === undefined && input.availability === undefined)
  )
    return json({ error: "Escolha ao menos uma alteração de publicação ou disponibilidade." }, 400);
  const published = input.published as boolean | undefined;
  const availability = input.availability as "available" | "pending" | "unknown" | undefined;
  return getDb().transaction(async (tx) => {
    // Match manual-save locks, then lock the rows so deletion cannot race the batch.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('site-album-catalog',0))`);
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended('site:' || selected.id,0)) from (select unnest(ARRAY[${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )}]::text[]) as id order by id) selected`,
    );
    const rows = await tx
      .select({ id: siteEntries.id, version: siteEntries.version, segment: siteEntries.segment })
      .from(siteEntries)
      .where(inArray(siteEntries.id, ids))
      .orderBy(asc(siteEntries.id))
      .for("update");
    const expected = new Map(entries.map((row) => [row.id, row.version]));
    if (
      rows.length !== entries.length ||
      rows.some((row) => row.segment !== "sports" || expected.get(row.id) !== row.version)
    )
      return json(
        {
          error:
            "Um dos álbuns foi alterado ou excluído. Nenhuma alteração foi aplicada. Recarregue a lista e selecione novamente.",
        },
        409,
      );
    await tx
      .update(siteEntries)
      .set({
        published,
        availability,
        ...(availability && availability !== "pending" ? { availableAt: null } : {}),
        version: sql`${siteEntries.version}+1`,
      })
      .where(and(eq(siteEntries.segment, "sports"), inArray(siteEntries.id, ids)));
    return json({ ok: true, updated: rows.length });
  });
}
