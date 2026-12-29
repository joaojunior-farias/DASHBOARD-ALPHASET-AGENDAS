import { activeAdminSession, adminCookie, hasPermission } from "../../shared/auth/admin-session.js";
import { requestSite } from "../../shared/http/request-context.js";
import { readCookie } from "../../shared/http/cookies.js";
import { monitoringData } from "../../integrations/railway/monitor.service.js";
export async function GET(request: Request) {
  if (requestSite(request.headers)?.kind !== "dashboard")
    return new Response(null, { status: 404 });
  const session = await activeAdminSession(readCookie(request, adminCookie));
  if (!session) return new Response(null, { status: 401 });
  if (!hasPermission(session, "admin")) return new Response(null, { status: 403 });
  return Response.json(await monitoringData(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
