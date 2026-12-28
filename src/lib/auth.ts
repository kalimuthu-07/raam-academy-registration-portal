import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "./db";

export const ADMIN_SESSION_COOKIE = "raam_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

export interface AdminSessionPayload {
  adminId: number;
  email: string;
  name: string;
  role: string;
  exp: number;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET environment variable must be configured (>= 16 chars).");
  }
  return secret;
}

function sign(data: string): string {
  return crypto.createHmac("sha256", getSessionSecret()).update(data).digest("base64url");
}

export function createSessionToken(payload: Omit<AdminSessionPayload, "exp">): string {
  const fullPayload: AdminSessionPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): AdminSessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  let expectedSig: string;
  try {
    expectedSig = sign(encoded);
  } catch {
    return null;
  }

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as AdminSessionPayload;
    if (!parsed || typeof parsed.adminId !== "number" || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    if (parsed.role !== "ADMIN") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function authenticateAdmin(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const admin = await prisma.adminUser.findUnique({
    where: { email: normalizedEmail },
  });
  if (!admin) return null;

  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) return null;

  return {
    adminId: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
  };
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  // Verify admin still exists in database
  const admin = await prisma.adminUser.findUnique({
    where: { id: payload.adminId },
    select: { id: true, email: true, name: true, role: true },
  });
  if (!admin || admin.role !== "ADMIN") return null;

  return payload;
}

export async function requireAdminSession(): Promise<
  { session: AdminSessionPayload; errorResponse: null } | { session: null; errorResponse: NextResponse }
> {
  const session = await getAdminSession();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Unauthorized. Administrator authentication is required." },
        { status: 401 }
      ),
    };
  }
  return { session, errorResponse: null };
}

export function shouldUseSecureCookie(request?: Request): boolean {
  if (process.env.VERCEL) return true;
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  if (request) {
    const forwardedProto = request.headers.get("x-forwarded-proto");
    if (forwardedProto) {
      return forwardedProto.split(",")[0].trim() === "https";
    }
    try {
      return new URL(request.url).protocol === "https:";
    } catch {
      // fall through
    }
  }
  return false;
}

export function attachAdminSessionCookie(
  response: NextResponse,
  token: string,
  request?: Request
) {
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearAdminSessionCookie(response: NextResponse, request?: Request) {
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: 0,
  });
}
