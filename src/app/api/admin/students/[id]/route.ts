import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { AdminActionError, updateStudentRegisterNumber } from "@/lib/admin";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const studentId = Number(id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return NextResponse.json({ error: "Invalid student ID." }, { status: 400 });
    }

    const body = await request.json();
    const updated = await updateStudentRegisterNumber(studentId, body, auth.session.adminId);
    return NextResponse.json({ student: updated });
  } catch (err) {
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Student verification update error:", err);
    return NextResponse.json(
      { error: "Unable to update student registration number." },
      { status: 500 }
    );
  }
}
