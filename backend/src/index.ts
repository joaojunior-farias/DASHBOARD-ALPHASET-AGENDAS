import {
  applicationEnvironment,
  assertDatabaseEnvironment,
} from "./shared/environment/environment.js";
/** Ponto de entrada HTTP. Autoriza o escopo do serviço antes de encaminhar a requisição às rotas de negócio. */
import { serviceAuthorization } from "./shared/auth/service-authorization.js";
import { requestSite } from "./shared/http/request-context.js";
import { activeAdminSession, adminCookie } from "./shared/auth/admin-session.js";
import { readCookie } from "./shared/http/cookies.js";
import { audit, cleanupSecurity } from "./shared/security/security.service.js";
import { serve } from "@hono/node-server";
import * as agenda from "./modules/agenda/agenda.routes.js";
import * as clients from "./modules/clients/clients.routes.js";
import * as calendar from "./modules/calendar/calendar.routes.js";
import * as photographers from "./modules/photographers/photographers.routes.js";
import * as session from "./modules/auth/session.routes.js";
import * as users from "./modules/users/users.routes.js";
import * as securityDashboard from "./modules/security/security.routes.js";
import * as site from "./modules/site/site.routes.js";
import * as calendarPoster from "./modules/site/calendar/calendar-poster.routes.js";
import * as siteVideo from "./modules/site/media/video.routes.js";
import * as serverMonitoring from "./modules/monitoring/monitoring.routes.js";
import * as profile from "./modules/profile/profile.routes.js";
import { closeDb } from "./infrastructure/database/index.js";

const authorize = serviceAuthorization(process.env.API_SERVICE_TOKEN, process.env.API_PUBLIC_TOKEN);
if (
  !/^[a-f0-9]{64}$/.test(process.env.MFA_ENCRYPTION_KEY || "") ||
  (process.env.SESSION_SECRET?.length ?? 0) < 32
)
  throw new Error("Configure MFA_ENCRYPTION_KEY e SESSION_SECRET antes de iniciar.");
if (applicationEnvironment() !== "production") assertDatabaseEnvironment();
const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Configure PORT com um número de porta válido.");
}

function error(message: string, status: number) {
  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

type Handler = (request: Request) => Response | Promise<Response>;
const routes = new Map<string, { GET?: Handler; POST?: Handler }>([
  ["/api/monitoramento", serverMonitoring],
  ["/api/seguranca", securityDashboard],
  ["/api/site", site],
  ["/api/site/imagem", { GET: site.imageGET }],
  ["/api/site/cartaz", calendarPoster],
  ["/api/site/video", siteVideo],
  ["/api/agenda", agenda],
  ["/api/calendario", calendar],
  ["/api/clientes", clients],
  ["/api/fotografos", photographers],
  ["/api/sessao", session],
  ["/api/usuarios", users],
  ["/api/perfil", profile],
]);

const server = serve(
  {
    hostname: process.env.HOST || "::",
    port,
    async fetch(request) {
      if (request.method === "GET" && new URL(request.url).pathname === "/health")
        return Response.json({ status: "ok" });
      const scope = authorize(request);
      if (!scope) return error("Acesso restrito.", 401);
      if (scope === "public" && requestSite(request.headers)?.kind !== "site")
        return error("Acesso restrito.", 403);

      const path = new URL(request.url).pathname;
      const handlers = routes.get(path);
      if (!handlers) return error("Página indisponível.", 404);
      const method = request.method;
      const handle = method === "GET" || method === "POST" ? handlers[method] : undefined;
      if (!handle) return error("Método indisponível.", 405);
      try {
        const actor =
          scope === "internal" &&
          method === "POST" &&
          requestSite(request.headers)?.kind === "dashboard"
            ? await activeAdminSession(readCookie(request, adminCookie))
            : null;
        const auditInput =
          actor && request.headers.get("content-type")?.split(";")[0].trim() === "application/json"
            ? await request
                .clone()
                .json()
                .catch(() => null)
            : null;
        const response = await handle(request);
        if (actor && response.ok) {
          const known = [
            "album-bulk-update",
            "catalog-save",
            "calendar-save",
            "calendar-remove",
            "calendar-feature",
            "calendar-artwork",
            "create",
            "update",
            "save",
            "settings",
            "remove",
            "publish",
            "unpublish",
            "close",
            "audience",
            "assign",
            "selection",
            "review",
            "reply",
            "reset",
            "visibility",
            "invite",
            "permissions",
            "sair",
          ];
          const action =
            typeof auditInput?.action === "string" && known.includes(auditInput.action)
              ? auditInput.action
              : "post";
          const target = auditInput?.id ?? auditInput?.eventId;
          await audit(
            path + ":" + action,
            actor.subject,
            typeof target === "string" && /^[a-f0-9-]{36}$/.test(target) ? target : "",
          );
        }
        return response;
      } catch (cause) {
        console.error(
          "Falha no processamento da API:",
          cause instanceof Error ? cause.message : "Erro desconhecido.",
        );
        return error("Não foi possível processar a solicitação.", 500);
      }
    },
  },
  ({ port }) => {
    console.log("Backend do Sistema Gestor - ALPHA SET ouvindo na porta " + port + ".");
  },
);

const cleanupTimer = setInterval(
  () => {
    void cleanupSecurity().catch(() => console.error("Falha na limpeza de sessões expiradas."));
  },
  15 * 60 * 1000,
);
cleanupTimer.unref();
function shutdown() {
  clearInterval(cleanupTimer);
  server.close(() => {
    void closeDb().catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    });
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
