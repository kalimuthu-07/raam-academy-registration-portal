import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizeRegNumber } from "@/lib/registration";

const lookupSchema = z.object({
  teamNumber: z.number().int().min(1).max(19),
  registrationNumber: z.string().trim().min(1, "Enter one member's register number."),
});

/**
 * Allows an already-registered team to view its own registration receipt
 * after verifying one of that team's approved member register numbers.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = lookupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid lookup request." },
        { status: 400 }
      );
    }

    const { teamNumber, registrationNumber } = parsed.data;
    const normalizedInput = normalizeRegNumber(registrationNumber);

    const team = await prisma.team.findUnique({
      where: { teamNumber },
      include: {
        students: { orderBy: { slotOrder: "asc" } },
        activeReservation: {
          include: {
            registration: true,
            project: true,
          },
        },
      },
    });

    if (!team) {
      return NextResponse.json({ error: "Team not found." }, { status: 404 });
    }

    if (!team.activeReservation) {
      return NextResponse.json(
        { error: `Team ${String(teamNumber).padStart(2, "0")} has not registered yet.` },
        { status: 404 }
      );
    }

    const matchesMember = team.students.some(
      (s) => s.registrationNumber && normalizeRegNumber(s.registrationNumber) === normalizedInput
    );

    if (!matchesMember) {
      return NextResponse.json(
        {
          error:
            "The register number does not match any approved member of this team. Students can only view their own team's registration.",
        },
        { status: 403 }
      );
    }

    const { registration, project } = team.activeReservation;

    return NextResponse.json({
      registration: {
        id: registration.id,
        referenceCode: registration.referenceCode,
        status: registration.status,
        submittedAt: registration.submittedAt,
        team: {
          teamNumber: team.teamNumber,
          group: team.group,
          expectedMemberCount: team.expectedMemberCount,
          members: team.students.map((s) => ({
            slotOrder: s.slotOrder,
            fullName: s.fullName,
            registrationNumber: s.registrationNumber,
          })),
        },
        project: {
          projectNumber: project.projectNumber,
          categoryCode: project.categoryCode,
          categoryName: project.categoryName,
          title: project.title,
          problemStatement: project.problemStatement,
        },
      },
    });
  } catch (error) {
    console.error("Registration lookup error:", error);
    return NextResponse.json(
      { error: "Unable to look up registration details." },
      { status: 500 }
    );
  }
}
