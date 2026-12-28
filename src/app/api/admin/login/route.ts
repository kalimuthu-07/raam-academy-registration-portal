import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  attachAdminSessionCookie,
  authenticateAdmin,
  createSessionToken,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { beginLoginAttempt, clearLoginAttempts, getClientIp } from "@/lib/rateLimit";

const loginSchema = z.object({
  email: z.string().trim().max(254).email("Enter a valid administrator email."),
  password: z.string().min(1, "Password is required.").max(256),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid login input." },
        { status: 400 }
      );
    }

    const ip = getClientIp(request);
    const attempt = await beginLoginAttempt(parsed.data.email, ip);
    if (!attempt.allowed) {
      const minutes = Math.ceil(attempt.retryAfterSeconds / 60);
      return NextResponse.json(
        { error: `Too many failed sign-in attempts. Please try again in ${minutes} minute(s).` },
        { status: 429, headers: { "Retry-After": String(attempt.retryAfterSeconds) } }
      );
    }

    const admin = await authenticateAdmin(parsed.data.email, parsed.data.password);
    if (!admin) {
      return NextResponse.json(
        { error: "Invalid administrator email or password." },
        { status: 401 }
      );
    }
    await clearLoginAttempts(parsed.data.email, ip);

    const token = createSessionToken(admin);

    await prisma.auditLog.create({
      data: {
        adminId: admin.adminId,
        action: "ADMIN_LOGIN",
        entity: "AdminUser",
        entityId: String(admin.adminId),
        reason: "Administrator signed in to the portal",
      },
    });

    const response = NextResponse.json({
      admin: {
        email: admin.email,
        name: admin.name,
        role: admin.role,
      },
    });
    attachAdminSessionCookie(response, token, request);
    return response;
  } catch (error) {
    console.error("Admin login error:", error);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
