import { NextResponse } from "next/server";
import { ensureSqliteConcurrencyPragmas, prisma } from "@/lib/db";
import { getPortalReadiness } from "@/lib/registration";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSqliteConcurrencyPragmas();

    const [readiness, teams, projects] = await Promise.all([
      getPortalReadiness(),
      prisma.team.findMany({
        orderBy: { teamNumber: "asc" },
        include: {
          students: {
            orderBy: { slotOrder: "asc" },
            select: {
              slotOrder: true,
              fullName: true,
              registrationNumber: true,
              isVerified: true,
            },
          },
          activeReservation: {
            select: { id: true },
          },
        },
      }),
      prisma.project.findMany({
        orderBy: { projectNumber: "asc" },
        include: {
          activeReservation: {
            select: { id: true },
          },
        },
      }),
    ]);

    const registeredTeamsCount = teams.filter((t) => Boolean(t.activeReservation)).length;
    const selectedProjectsCount = projects.filter((p) => Boolean(p.activeReservation)).length;
    const totalStudents = teams.reduce((sum, t) => sum + t.students.length, 0);

    return NextResponse.json({
      portalReadiness: readiness,
      stats: {
        totalStudents,
        totalTeams: teams.length,
        totalProjects: projects.length,
        registeredTeams: registeredTeamsCount,
        pendingTeams: teams.length - registeredTeamsCount,
        availableProjects: projects.length - selectedProjectsCount,
        selectedProjects: selectedProjectsCount,
      },
      teams: teams.map((t) => ({
        teamNumber: t.teamNumber,
        group: t.group,
        expectedMemberCount: t.expectedMemberCount,
        isRegistered: Boolean(t.activeReservation),
        members: t.students,
      })),
      projects: projects.map((p) => ({
        projectNumber: p.projectNumber,
        categoryCode: p.categoryCode,
        categoryName: p.categoryName,
        title: p.title,
        problemStatement: p.problemStatement,
        status: p.activeReservation ? "Already Selected" : "Available",
      })),
    });
  } catch (error) {
    console.error("Error loading portal state:", error);
    return NextResponse.json(
      { error: "Unable to load registration portal data. Please try again." },
      { status: 500 }
    );
  }
}
