import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { AdminActionError, correctTeamRegistration } from "@/lib/admin";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = await correctTeamRegistration(id, body, auth.session.adminId);
    return NextResponse.json({ registration: updated });
  } catch (err) {
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Registration correction error:", err);
    return NextResponse.json(
      { error: "Unable to update registration." },
      { status: 500 }
    );
  }
}
