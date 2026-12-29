import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "../../infrastructure/database/index.js";
import { dashboardSessions, dashboardUsers } from "../../infrastructure/database/schema.js";
export const adminCookie = "alpha_set_admin";
export const adminSessionSeconds = 8 * 60 * 60;
export const modules = ["agenda", "clients", "site", "admin"] as const;
export type Module = (typeof modules)[number];
export type AdminSession =
  { role: "master"; subject: "master" } | { role: "operator"; subject: string; version: number };
export type ActiveAdmin = AdminSession & { permissions: Module[] };
export const hasPermission = (session: ActiveAdmin, permission: Module) =>
  session.role === "master" ||
  session.permissions.includes("admin") ||
  session.permissions.includes(permission);
export function masterUsername() {
  return process.env.ADMIN_USERNAME?.trim() || "AlphaSetStudio";
}
export function usernameKey(input: unknown) {
  if (typeof input !== "string" || input.length > 80) return null;
  const value = input.normalize("NFKC").trim();
  return value.length >= 2 && !/[\u0000-\u001f\u007f]/u.test(value) ? value.toLowerCase() : null;
}
function masterPassword() {
  const value = process.env.ADMIN_PASSWORD;
  if (!value || value.length < 12 || value.length > 256)
    throw new Error("Configure ADMIN_PASSWORD com 12 a 256 caracteres.");
  return value;
}
export function verifyMasterPassword(password: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(password), hash(masterPassword()));
}
export function credentialStamp(session: AdminSession) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Configure SESSION_SECRET.");
  return createHmac("sha256", secret)
    .update(
      session.role === "master"
        ? masterUsername() + "\0" + masterPassword()
        : session.subject + ":" + session.version,
    )
    .digest("hex");
}
export const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
export async function newAdminSession(session: AdminSession) {
  const token = randomBytes(32).toString("hex");
  await getDb()
    .insert(dashboardSessions)
    .values({
      tokenHash: hashToken(token),
      role: session.role,
      subject: session.subject,
      credentialVersion: session.role === "operator" ? session.version : 1,
      credentialStamp: credentialStamp(session),
      expiresAt: new Date(Date.now() + adminSessionSeconds * 1000),
    });
  return token;
}
export async function revokeAdminSession(token: string | undefined) {
  if (token && /^[a-f0-9]{64}$/.test(token))
    await getDb()
      .delete(dashboardSessions)
      .where(eq(dashboardSessions.tokenHash, hashToken(token)));
}
export async function activeAdminSession(token: string | undefined): Promise<ActiveAdmin | null> {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const now = new Date();
  const [row] = await getDb()
    .update(dashboardSessions)
    .set({ lastSeenAt: now })
    .where(
      and(
        eq(dashboardSessions.tokenHash, hashToken(token)),
        gt(dashboardSessions.expiresAt, now),
        gt(dashboardSessions.lastSeenAt, new Date(now.getTime() - 30 * 60 * 1000)),
      ),
    )
    .returning();
  if (!row) return null;
  const identity: AdminSession =
    row.role === "master"
      ? { role: "master", subject: "master" }
      : { role: "operator", subject: row.subject, version: row.credentialVersion };
  if (row.credentialStamp !== credentialStamp(identity)) return null;
  if (identity.role === "master") return { ...identity, permissions: [...modules] };
  const [account] = await getDb()
    .select()
    .from(dashboardUsers)
    .where(
      and(
        eq(dashboardUsers.id, row.subject),
        eq(dashboardUsers.passwordVersion, row.credentialVersion),
        eq(dashboardUsers.mustChangePassword, false),
      ),
    );
  return account
    ? {
        ...identity,
        permissions: account.permissions.includes("admin")
          ? [...modules]
          : modules.filter((module) => account.permissions.includes(module)),
      }
    : null;
}
export async function validAdminSession(token: string | undefined, permission?: Module) {
  const session = await activeAdminSession(token);
  return Boolean(session && (!permission || hasPermission(session, permission)));
}
