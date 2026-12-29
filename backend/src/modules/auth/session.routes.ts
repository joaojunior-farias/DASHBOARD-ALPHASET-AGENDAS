import {
  type AdminSession,
  adminCookie,
  adminSessionSeconds,
  masterUsername,
  newAdminSession,
  activeAdminSession,
  revokeAdminSession,
  hashToken,
  usernameKey,
  verifyMasterPassword,
} from "../../shared/auth/admin-session.js";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../../infrastructure/database/index.js";
import { dashboardUsers } from "../../infrastructure/database/schema.js";
import { acceptsJson, cookieOptions, requestSite } from "../../shared/http/request-context.js";
import { readCookie, writeCookie } from "../../shared/http/cookies.js";
import { authenticateDashboardUser } from "../users/permissions.service.js";
import { passwordCredentials, validPassword } from "../../shared/auth/passwords.js";

import { beginSecondFactor, completeSecondFactor, clearChallenge } from "../../shared/auth/mfa.js";
import { audit, authAllowed, throttled } from "../../shared/security/security.service.js";

function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const site = requestSite(request.headers);
  if (site?.kind !== "dashboard") return json({ error: "Página indisponível." }, 404);
  const session = await activeAdminSession(readCookie(request, adminCookie));
  return json(
    session
      ? { signedIn: true, role: session.role, permissions: session.permissions }
      : { signedIn: false },
  );
}

export async function POST(request: Request) {
  const site = requestSite(request.headers);
  if (site?.kind !== "dashboard") return json({ error: "Página indisponível." }, 404);
  if (!acceptsJson(request.headers, site.origin))
    return json({ error: "Solicitação inválida." }, 403);

  let input: {
    action?: unknown;
    username?: unknown;
    password?: unknown;
    newPassword?: unknown;
    code?: unknown;
  };
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return json({ error: "Solicitação inválida." }, 400);
    }
    input = value;
  } catch {
    return json({ error: "Solicitação inválida." }, 400);
  }

  const result = json({ ok: true });
  if (input.action === "sair") {
    await revokeAdminSession(readCookie(request, adminCookie));
    await clearChallenge(request, result, site.origin);
    writeCookie(result, adminCookie, "", cookieOptions(site.origin, 0));
    return result;
  }

  if (input.action === "verify-mfa") return completeSecondFactor(request, site.origin, input.code);
  const username = usernameKey(input.username);
  const { password, newPassword } = input;
  const invalid = async () => {
    await audit("auth.failed", "account:" + hashToken(username || "invalid").slice(0, 32));
    return json({ error: "Usuário ou senha incorretos." }, 401);
  };
  if (!username || typeof password !== "string" || password.length > 256) return invalid();
  if (!(await authAllowed(request, username))) return throttled();
  let session: AdminSession;
  if (username === usernameKey(masterUsername())) {
    if (input.action === "trocar-senha" || !verifyMasterPassword(password)) return invalid();
    session = { role: "master", subject: "master" };
  } else {
    const account = await authenticateDashboardUser(username, password);
    if (!account) return invalid();
    if (account.mustChangePassword && input.action !== "trocar-senha") {
      const required = json({ changeRequired: true }, 428);
      writeCookie(required, adminCookie, "", cookieOptions(site.origin, 0));
      return required;
    }
    let version = account.passwordVersion;
    if (input.action === "trocar-senha") {
      if (!account.mustChangePassword) return invalid();
      if (!validPassword(newPassword) || newPassword === password) {
        return json(
          { error: "Escolha uma senha nova, diferente da temporária, com 12 a 256 caracteres." },
          400,
        );
      }
      const [changed] = await getDb()
        .update(dashboardUsers)
        .set({
          ...(await passwordCredentials(newPassword)),
          mustChangePassword: false,
          passwordVersion: sql`${dashboardUsers.passwordVersion} + 1`,
        })
        .where(
          and(
            eq(dashboardUsers.id, account.id),
            eq(dashboardUsers.passwordVersion, account.passwordVersion),
          ),
        )
        .returning({ version: dashboardUsers.passwordVersion });
      if (!changed) return invalid();
      version = changed.version;
    }
    session = { role: "operator", subject: account.id, version };
  }
  return beginSecondFactor(session, site.origin);
}
