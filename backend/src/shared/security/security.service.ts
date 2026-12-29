import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "../../infrastructure/database/index.js";
export async function rateLimit(
  scope: string,
  identity: string,
  limit: number,
  seconds: number,
  now = Date.now(),
) {
  const window = Math.floor(now / (seconds * 1000));
  const key = createHash("sha256")
    .update(scope + ":" + window + ":" + identity)
    .digest("hex");
  const expires = new Date((window + 2) * seconds * 1000);
  const result = await getDb()
    .execute(sql`INSERT INTO auth_limits(key,count,expires_at) VALUES(${key},1,${expires})
  ON CONFLICT(key) DO UPDATE SET count=auth_limits.count+1 RETURNING count`);
  return Number(result.rows[0]?.count) <= limit;
}
export async function authAllowed(request: Request, identity: string) {
  const host = request.headers.get("x-alpha-set-host") || "unknown";
  // The account limit remains effective even if a visitor spoofs a proxy IP header.
  const ip = request.headers.get("x-alpha-client-ip") || "unknown";
  return (
    (await rateLimit("account:" + host, identity, 8, 900)) &&
    (await rateLimit("source:" + host, ip, ip === "unknown" ? 150 : 40, 300))
  );
}
export const throttled = () =>
  Response.json(
    { error: "Muitas tentativas. Aguarde alguns minutos antes de tentar novamente." },
    { status: 429, headers: { "Retry-After": "900", "Cache-Control": "no-store" } },
  );
export async function audit(action: string, actor: string, target = "") {
  await getDb().execute(
    sql`INSERT INTO security_audit(action,actor,target) VALUES(${action.slice(0, 120)},${actor.slice(0, 120)},${target.slice(0, 200)})`,
  );
}
export async function cleanupSecurity() {
  await getDb().execute(sql`DELETE FROM auth_limits WHERE expires_at < now()`);
  await getDb().execute(
    sql`DELETE FROM dashboard_sessions WHERE expires_at < now() OR last_seen_at < now() - interval '30 minutes'`,
  );
  await getDb().execute(sql`DELETE FROM admin_challenges WHERE expires_at < now()`);
  await getDb().execute(
    sql`DELETE FROM registration_invites WHERE expires_at < now() - interval '7 days'`,
  );
}
