import { asc, eq, sql } from "drizzle-orm";
import { uuidPattern } from "../agenda/agenda.model.js";
import { getDb } from "../../infrastructure/database/index.js";
import {
  dashboardProfiles,
  dashboardUsers,
  photographers,
  photographerSessions,
  dashboardSessions,
  adminFactors,
  adminChallenges,
} from "../../infrastructure/database/schema.js";
import {
  activeAdminSession,
  adminCookie,
  masterUsername,
  usernameKey,
  hasPermission,
  modules,
} from "../../shared/auth/admin-session.js";
import { acceptsJson, requestSite } from "../../shared/http/request-context.js";
import { readCookie } from "../../shared/http/cookies.js";
import { createDashboardUser } from "./permissions.service.js";
import { passwordCredentials, validPassword } from "../../shared/auth/passwords.js";

import { newTeamInvite } from "../photographers/invitations.service.js";

function json(value: unknown, status: number) {
  return Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  if (requestSite(request.headers)?.kind !== "dashboard")
    return json({ error: "Página indisponível." }, 404);
  const session = await activeAdminSession(readCookie(request, adminCookie));
  if (!session) return json({ error: "Entre no painel para continuar." }, 401);
  if (!hasPermission(session, "admin") && !hasPermission(session, "agenda"))
    return json({ error: "Sem permissão para a equipe." }, 403);
  const db = getDb();
  const team = await db
    .select({
      id: photographers.id,
      name: photographers.name,
      email: photographers.email,
      mustChangePassword: photographers.mustChangePassword,
      onlySelectedEvents: photographers.onlySelectedEvents,
    })
    .from(photographers)
    .orderBy(asc(photographers.name), asc(photographers.email));
  if (!hasPermission(session, "admin"))
    return json(
      {
        photographers: team.map(({ id, name, email, onlySelectedEvents }) => ({
          id,
          name,
          email,
          onlySelectedEvents,
        })),
      },
      200,
    );
  const users = await db
    .select({
      id: dashboardUsers.id,
      name: dashboardUsers.usernameKey,
      mustChangePassword: dashboardUsers.mustChangePassword,
      permissions: dashboardUsers.permissions,
    })
    .from(dashboardUsers)
    .orderBy(asc(dashboardUsers.usernameKey));
  return json(
    { users, photographers: team, resetAvailable: validPassword(process.env.USER_RESET_PASSWORD) },
    200,
  );
}

export async function POST(request: Request) {
  const site = requestSite(request.headers);
  if (site?.kind !== "dashboard") return json({ error: "Página indisponível." }, 404);
  if (!acceptsJson(request.headers, site.origin))
    return json({ error: "Solicitação inválida." }, 403);
  const session = await activeAdminSession(readCookie(request, adminCookie));
  if (!session) return json({ error: "Entre no painel para continuar." }, 401);
  if (!hasPermission(session, "admin"))
    return json({ error: "Somente administradores completos podem gerenciar usuários." }, 403);

  let body: Record<string, unknown>;
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return json({ error: "Solicitação inválida." }, 400);
    }
    body = value as Record<string, unknown>;
  } catch {
    return json({ error: "Solicitação inválida." }, 400);
  }

  if (body.action === "invite") {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof body.onlySelectedEvents !== "boolean"
    )
      return json({ error: "Informe o e-mail do fotógrafo." }, 400);
    const invite = await newTeamInvite(email, body.onlySelectedEvents);
    const url = new URL(site.agenda);
    url.hash = "convite=" + invite.token;
    return json({ invite: url.href, expiresAt: invite.expiresAt.toISOString() }, 201);
  }
  if (body.action === "permissions") {
    if (
      typeof body.id !== "string" ||
      !uuidPattern.test(body.id) ||
      !Array.isArray(body.permissions) ||
      !body.permissions.length ||
      body.permissions.some((value) => !modules.includes(value)) ||
      new Set(body.permissions).size !== body.permissions.length
    )
      return json({ error: "Selecione as permissões do operador." }, 400);
    const [account] = await getDb()
      .update(dashboardUsers)
      .set({ permissions: body.permissions })
      .where(eq(dashboardUsers.id, body.id))
      .returning({ id: dashboardUsers.id });
    return account ? json({ ok: true }, 200) : json({ error: "Conta indisponível." }, 404);
  }
  if (body.action === "reset") return resetPassword(body);
  if (body.action === "remove") return removeUser(body);
  if (body.action === "visibility") {
    if (
      typeof body.id !== "string" ||
      !uuidPattern.test(body.id) ||
      typeof body.onlySelectedEvents !== "boolean"
    ) {
      return json({ error: "Escolha um fotógrafo e uma opção válida." }, 400);
    }
    const [account] = await getDb()
      .update(photographers)
      .set({ onlySelectedEvents: body.onlySelectedEvents })
      .where(eq(photographers.id, body.id))
      .returning({ id: photographers.id });
    return account ? json({ ok: true }, 200) : json({ error: "Conta indisponível." }, 404);
  }
  if (body.fullAdmin !== undefined && typeof body.fullAdmin !== "boolean")
    return json({ error: "Escolha um perfil de acesso válido." }, 400);
  const username = usernameKey(body.username);
  if (!username) return json({ error: "Use um nome de usuário com 2 a 80 caracteres." }, 400);
  const { password } = body;
  if (!validPassword(password)) {
    return json({ error: "Use uma senha com 12 a 256 caracteres." }, 400);
  }

  if (
    username === usernameKey(masterUsername()) ||
    !(await createDashboardUser(
      username,
      password,
      body.fullAdmin ? [...modules] : ["agenda", "clients"],
    ))
  ) {
    return json({ error: "Já existe uma conta com esse nome de usuário." }, 409);
  }
  return json({ ok: true }, 201);
}

async function removeUser(body: Record<string, unknown>) {
  const { id, kind } = body;
  if (
    typeof id !== "string" ||
    !uuidPattern.test(id) ||
    (kind !== "operator" && kind !== "photographer")
  ) {
    return json({ error: "Escolha uma conta válida. A conta master não pode ser excluída." }, 400);
  }
  const removed = await getDb().transaction(async (tx) => {
    if (kind === "operator") {
      const [account] = await tx
        .delete(dashboardUsers)
        .where(eq(dashboardUsers.id, id))
        .returning({ id: dashboardUsers.id });
      if (account) {
        await tx.delete(dashboardProfiles).where(eq(dashboardProfiles.subject, id));
        await tx.delete(dashboardSessions).where(eq(dashboardSessions.subject, id));
        await tx.delete(adminFactors).where(eq(adminFactors.subject, id));
        await tx.delete(adminChallenges).where(eq(adminChallenges.subject, id));
      }
      return Boolean(account);
    }
    // Account sessions and event permissions cascade; historical replies retain their names.
    const [account] = await tx
      .delete(photographers)
      .where(eq(photographers.id, id))
      .returning({ id: photographers.id });
    return Boolean(account);
  });
  return removed ? json({ ok: true }, 200) : json({ error: "Conta indisponível." }, 404);
}

async function resetPassword(body: Record<string, unknown>) {
  const { id, kind } = body;
  if (
    typeof id !== "string" ||
    !uuidPattern.test(id) ||
    (kind !== "operator" && kind !== "photographer")
  ) {
    return json({ error: "Escolha uma conta válida." }, 400);
  }
  const temporary = process.env.USER_RESET_PASSWORD;
  if (!validPassword(temporary))
    return json(
      { error: "Configure USER_RESET_PASSWORD no backend com 12 a 256 caracteres." },
      409,
    );
  const credentials = await passwordCredentials(temporary);
  const db = getDb();
  const updated = await db.transaction(async (tx) => {
    if (kind === "operator") {
      const [account] = await tx
        .update(dashboardUsers)
        .set({
          ...credentials,
          mustChangePassword: true,
          passwordVersion: sql`${dashboardUsers.passwordVersion} + 1`,
        })
        .where(eq(dashboardUsers.id, id))
        .returning({ id: dashboardUsers.id });
      return Boolean(account);
    }
    const [account] = await tx
      .update(photographers)
      .set({ ...credentials, mustChangePassword: true })
      .where(eq(photographers.id, id))
      .returning({ id: photographers.id });
    if (!account) return false;
    await tx.delete(photographerSessions).where(eq(photographerSessions.photographerId, id));
    return true;
  });
  return updated ? json({ ok: true }, 200) : json({ error: "Conta indisponível." }, 404);
}
