import { NextRequest, NextResponse } from "next/server";
import { RegistrationError, submitTeamRegistration } from "@/lib/registration";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const registration = await submitTeamRegistration(body);
    return NextResponse.json({ registration }, { status: 201 });
  } catch (err) {
    if (err instanceof RegistrationError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Invalid JSON payload.", code: "INVALID_JSON" },
        { status: 400 }
      );
    }
    console.error("Unexpected registration error:", err);
    return NextResponse.json(
      {
        error: "An unexpected error occurred while saving your registration. No lock was applied. Please try again.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
