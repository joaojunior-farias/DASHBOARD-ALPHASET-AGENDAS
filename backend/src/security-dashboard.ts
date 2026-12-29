import { sql } from "drizzle-orm";
import { getDb } from "./db/index.js";
import { activeAdminSession, adminCookie, hasPermission } from "./server/admin-session.js";
import { requestSite } from "./server/config.js";
import { readCookie } from "./server/cookies.js";
export async function GET(request: Request) {
 if (requestSite(request.headers)?.kind !== "dashboard") return new Response(null, { status: 404 });
 const session = await activeAdminSession(readCookie(request, adminCookie));
 if (!session) return new Response(null, { status: 401 });
 if (!hasPermission(session, "admin")) return new Response(null, { status: 403 });
 const result = await getDb().execute(sql`select id,action,actor,target,created_at as "createdAt" from security_audit order by created_at desc limit 100`);
 return Response.json({ events: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
}
