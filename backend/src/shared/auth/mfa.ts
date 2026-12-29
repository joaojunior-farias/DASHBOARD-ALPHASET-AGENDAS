import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "../../infrastructure/database/index.js";
import {
  adminChallenges,
  adminFactors,
  dashboardUsers,
} from "../../infrastructure/database/schema.js";
import {
  type AdminSession,
  adminCookie,
  adminSessionSeconds,
  credentialStamp,
  hashToken,
  masterUsername,
  newAdminSession,
  revokeAdminSession,
} from "./admin-session.js";
import { cookieOptions } from "../http/request-context.js";
import { readCookie, writeCookie } from "../http/cookies.js";
import { audit, authAllowed, throttled } from "../security/security.service.js";
const challengeCookie = "alpha_set_second_factor";
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(bytes: Buffer) {
  let bits = 0,
    buffer = 0,
    result = "";
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      result += alphabet[(buffer >>> bits) & 31];
    }
  }
  if (bits) result += alphabet[(buffer << (5 - bits)) & 31];
  return result;
}
function decode32(secret: string) {
  let bits = 0,
    buffer = 0;
  const output: number[] = [];
  for (const char of secret) {
    const n = alphabet.indexOf(char);
    if (n < 0) throw new Error("Chave inválida.");
    buffer = (buffer << 5) | n;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >>> bits) & 255);
    }
  }
  return Buffer.from(output);
}
export function totpCode(secret: string, counter: number) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", decode32(secret)).update(message).digest();
  const offset = digest[19] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
function matchingCounter(secret: string, code: string, last = -1) {
  if (!/^\d{6}$/.test(code)) return null;
  const current = Math.floor(Date.now() / 30000);
  for (const step of [current, current - 1, current + 1])
    if (step > last && timingSafeEqual(Buffer.from(totpCode(secret, step)), Buffer.from(code)))
      return step;
  return null;
}
function encryptionKey() {
  const key = process.env.MFA_ENCRYPTION_KEY || "";
  if (!/^[a-f0-9]{64}$/.test(key))
    throw new Error("Configure MFA_ENCRYPTION_KEY com 64 caracteres hexadecimais.");
  return Buffer.from(key, "hex");
}
function encrypt(value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  return Buffer.concat([
    iv,
    cipher.update(value, "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
}
function decrypt(value: string) {
  const bytes = Buffer.from(value, "base64"),
    cipher = createDecipheriv("aes-256-gcm", encryptionKey(), bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]).toString("utf8");
}
const recoveryHash = (value: string) =>
  createHash("sha256")
    .update("alpha-recovery:" + value.replace(/[-\s]/g, "").toUpperCase())
    .digest("hex");
const json = (value: unknown, status: number) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
export async function beginSecondFactor(session: AdminSession, origin: URL) {
  const [factor] = await getDb()
    .select()
    .from(adminFactors)
    .where(eq(adminFactors.subject, session.subject));
  const token = randomBytes(32).toString("hex"),
    secret = base32(randomBytes(20));
  const recoveryCodes = Array.from({ length: 8 }, () =>
    randomBytes(8).toString("hex").toUpperCase().match(/.{4}/g)!.join("-"),
  );
  const payload: Record<string, unknown> = {
    session,
    stamp: credentialStamp(session),
    enrollment: !factor,
    ...(!factor
      ? { secretCiphertext: encrypt(secret), recoveryHashes: recoveryCodes.map(recoveryHash) }
      : {}),
  };
  await getDb()
    .insert(adminChallenges)
    .values({
      tokenHash: hashToken(token),
      subject: session.subject,
      payload,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    })
    .onConflictDoUpdate({
      target: adminChallenges.subject,
      set: {
        tokenHash: hashToken(token),
        payload,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    });
  const [account] =
    session.role === "operator"
      ? await getDb()
          .select({ username: dashboardUsers.usernameKey })
          .from(dashboardUsers)
          .where(eq(dashboardUsers.id, session.subject))
      : [];
  const label =
    "Alpha Set:" +
    (session.role === "master" ? masterUsername() : (account?.username ?? session.subject));
  const result = json(
    {
      secondFactor: factor
        ? { stage: "verify" }
        : {
            stage: "enroll",
            secret,
            otpauth: `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=Alpha%20Set&algorithm=SHA1&digits=6&period=30`,
            recoveryCodes,
          },
    },
    428,
  );
  writeCookie(result, challengeCookie, token, cookieOptions(origin, 300));
  return result;
}
export async function clearChallenge(request: Request, response: Response, origin: URL) {
  const token = readCookie(request, challengeCookie);
  if (token && /^[a-f0-9]{64}$/.test(token))
    await getDb()
      .delete(adminChallenges)
      .where(eq(adminChallenges.tokenHash, hashToken(token)));
  writeCookie(response, challengeCookie, "", cookieOptions(origin, 0));
}
export async function completeSecondFactor(request: Request, origin: URL, code: unknown) {
  const token = readCookie(request, challengeCookie);
  if (!token || !/^[a-f0-9]{64}$/.test(token) || typeof code !== "string" || code.length > 40)
    return json({ error: "Reabra o login para confirmar o acesso." }, 401);
  if (!(await authAllowed(request, "mfa:" + hashToken(token)))) return throttled();
  const result = await getDb().transaction(async (tx) => {
    const [challenge] = await tx
      .select()
      .from(adminChallenges)
      .where(
        and(
          eq(adminChallenges.tokenHash, hashToken(token)),
          gt(adminChallenges.expiresAt, new Date()),
        ),
      )
      .for("update");
    if (!challenge) return null;
    const payload = challenge.payload,
      session = payload.session as AdminSession;
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${"mfa:" + session.subject}, 0))`,
    );
    if (payload.stamp !== credentialStamp(session)) return null;
    if (session.role === "operator") {
      const [account] = await tx
        .select()
        .from(dashboardUsers)
        .where(
          and(
            eq(dashboardUsers.id, session.subject),
            eq(dashboardUsers.passwordVersion, session.version),
            eq(dashboardUsers.mustChangePassword, false),
          ),
        );
      if (!account) return null;
    }
    const [factor] = await tx
      .select()
      .from(adminFactors)
      .where(eq(adminFactors.subject, session.subject))
      .for("update");
    if (payload.enrollment) {
      if (
        factor ||
        typeof payload.secretCiphertext !== "string" ||
        !Array.isArray(payload.recoveryHashes)
      )
        return null;
      const counter = matchingCounter(decrypt(payload.secretCiphertext), code.trim());
      if (counter === null) return null;
      await tx.insert(adminFactors).values({
        subject: session.subject,
        secretCiphertext: payload.secretCiphertext,
        recoveryHashes: payload.recoveryHashes as string[],
        lastCounter: counter,
      });
    } else {
      if (!factor) return null;
      const counter = matchingCounter(
        decrypt(factor.secretCiphertext),
        code.trim(),
        factor.lastCounter,
      );
      const recovery = recoveryHash(code),
        recovered = factor.recoveryHashes.includes(recovery);
      if (counter === null && !recovered) return null;
      await tx
        .update(adminFactors)
        .set(
          counter !== null
            ? { lastCounter: counter }
            : { recoveryHashes: factor.recoveryHashes.filter((value) => value !== recovery) },
        )
        .where(eq(adminFactors.subject, session.subject));
    }
    await tx.delete(adminChallenges).where(eq(adminChallenges.tokenHash, challenge.tokenHash));
    return { session, enrolled: Boolean(payload.enrollment) };
  });
  if (!result)
    return json(
      {
        error:
          "Código inválido, já utilizado ou login expirado. Tente um novo código ou reabra o login.",
      },
      401,
    );
  await revokeAdminSession(readCookie(request, adminCookie));
  const response = json({ ok: true }, 200);
  writeCookie(
    response,
    adminCookie,
    await newAdminSession(result.session),
    cookieOptions(origin, adminSessionSeconds),
  );
  writeCookie(response, challengeCookie, "", cookieOptions(origin, 0));
  await audit(result.enrolled ? "mfa.enrolled" : "auth.login", result.session.subject);
  return response;
}
