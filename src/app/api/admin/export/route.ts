import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { buildRegistrationsWorkbook } from "@/lib/excel";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const scopeParam = request.nextUrl.searchParams.get("scope");
    const scope: "complete" | "students" = scopeParam === "students" ? "students" : "complete";

    const buffer = await buildRegistrationsWorkbook(scope);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename =
      scope === "students"
        ? `RAAM_Academy_Student_Wise_Registrations_${dateStamp}.xlsx`
        : `RAAM_Academy_Final_Project_Registrations_${dateStamp}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Excel export error:", error);
    return NextResponse.json(
      { error: "Failed to generate Excel export." },
      { status: 500 }
    );
  }
}
