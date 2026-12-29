import { randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "../../infrastructure/database/index.js";
import { registrationInvites } from "../../infrastructure/database/schema.js";
import { hashToken } from "../../shared/auth/admin-session.js";
import { cookieOptions } from "../../shared/http/request-context.js";
import { readCookie, writeCookie } from "../../shared/http/cookies.js";
const inviteCookie = "alpha_set_equipe";
export async function newTeamInvite(email: string, onlySelectedEvents: boolean) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  await getDb()
    .insert(registrationInvites)
    .values({ tokenHash: hashToken(token), email, onlySelectedEvents, expiresAt });
  return { token, expiresAt };
}
export async function invitedParticipant(request: Request) {
  const token = readCookie(request, inviteCookie);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [invite] = await getDb()
    .select()
    .from(registrationInvites)
    .where(
      and(
        eq(registrationInvites.tokenHash, hashToken(token)),
        gt(registrationInvites.expiresAt, new Date()),
        isNull(registrationInvites.usedAt),
      ),
    );
  return invite ?? null;
}
export async function acceptTeamInvite(
  request: Request,
  response: Response,
  origin: URL,
  token: unknown,
) {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return false;
  const [invite] = await getDb()
    .select()
    .from(registrationInvites)
    .where(
      and(
        eq(registrationInvites.tokenHash, hashToken(token)),
        gt(registrationInvites.expiresAt, new Date()),
        isNull(registrationInvites.usedAt),
      ),
    );
  if (!invite) return false;
  writeCookie(response, inviteCookie, token, cookieOptions(origin, 48 * 60 * 60));
  return true;
}
export function clearTeamInvite(response: Response, origin: URL) {
  writeCookie(response, inviteCookie, "", cookieOptions(origin, 0));
}
