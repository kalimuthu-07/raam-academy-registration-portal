import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { AdminActionError, cancelTeamRegistration } from "@/lib/admin";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const cancelled = await cancelTeamRegistration(id, body, auth.session.adminId);
    return NextResponse.json({ registration: cancelled });
  } catch (err) {
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Registration cancel error:", err);
    return NextResponse.json(
      { error: "Unable to cancel registration." },
      { status: 500 }
    );
  }
}
