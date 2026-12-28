import crypto from "crypto";
import { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "./db";

const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const ACCOUNT_LIMIT = 5;
const IP_LIMIT = 20;

function hashKey(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

function attemptKeys(email: string, ip: string) {
  return {
    account: hashKey(`account:${email.trim().toLowerCase()}:${ip}`),
    ip: hashKey(`ip:${ip}`),
  };
}

// Counts the attempt atomically before the password is checked, so parallel
// requests cannot slip past the limit.
async function consume(client: PrismaClient, key: string, limit: number, now: Date) {
  const windowCutoff = new Date(now.getTime() - WINDOW_MS);
  const lockUntil = new Date(now.getTime() + LOCK_MS);

  const rows = await client.$queryRaw<{ failures: number; lockedUntil: Date | null }[]>`
    INSERT INTO "LoginAttempt" ("key", "failures", "windowStart", "lockedUntil")
    VALUES (${key}, 1, ${now}::timestamptz, NULL)
    ON CONFLICT ("key") DO UPDATE SET
      "failures" = CASE
        WHEN "LoginAttempt"."lockedUntil" > ${now}::timestamptz THEN "LoginAttempt"."failures" + 1
        WHEN "LoginAttempt"."lockedUntil" IS NOT NULL OR "LoginAttempt"."windowStart" <= ${windowCutoff}::timestamptz THEN 1
        ELSE "LoginAttempt"."failures" + 1
      END,
      "windowStart" = CASE
        WHEN "LoginAttempt"."lockedUntil" > ${now}::timestamptz THEN "LoginAttempt"."windowStart"
        WHEN "LoginAttempt"."lockedUntil" IS NOT NULL OR "LoginAttempt"."windowStart" <= ${windowCutoff}::timestamptz THEN ${now}::timestamptz
        ELSE "LoginAttempt"."windowStart"
      END,
      "lockedUntil" = CASE
        WHEN "LoginAttempt"."lockedUntil" > ${now}::timestamptz THEN "LoginAttempt"."lockedUntil"
        WHEN "LoginAttempt"."lockedUntil" IS NOT NULL OR "LoginAttempt"."windowStart" <= ${windowCutoff}::timestamptz THEN NULL
        WHEN "LoginAttempt"."failures" + 1 > ${limit}::int THEN ${lockUntil}::timestamptz
        ELSE NULL
      END
    RETURNING "failures", "lockedUntil"`;

  const row = rows[0];
  return row.lockedUntil && row.lockedUntil > now ? row.lockedUntil : null;
}

export async function beginLoginAttempt(
  email: string,
  ip: string,
  client: PrismaClient = defaultPrisma,
  now: Date = new Date()
): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }> {
  const keys = attemptKeys(email, ip);
  const ipLock = await consume(client, keys.ip, IP_LIMIT, now);
  const lock = ipLock ?? (await consume(client, keys.account, ACCOUNT_LIMIT, now));
  if (lock) {
    return { allowed: false, retryAfterSeconds: Math.ceil((lock.getTime() - now.getTime()) / 1000) };
  }
  return { allowed: true };
}

export async function clearLoginAttempts(
  email: string,
  ip: string,
  client: PrismaClient = defaultPrisma
) {
  const keys = attemptKeys(email, ip);
  await client.loginAttempt.deleteMany({ where: { key: keys.account } });
  await client.loginAttempt.updateMany({
    where: { key: keys.ip, failures: { gt: 0 } },
    data: { failures: { decrement: 1 } },
  });
  const stale = new Date(Date.now() - WINDOW_MS - LOCK_MS);
  await client.loginAttempt.deleteMany({ where: { windowStart: { lt: stale } } });
}
