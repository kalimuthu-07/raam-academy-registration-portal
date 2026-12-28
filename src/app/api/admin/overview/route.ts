import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { ensureSqliteConcurrencyPragmas, prisma } from "@/lib/db";
import { getPortalReadiness } from "@/lib/registration";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await ensureSqliteConcurrencyPragmas();

    const [readiness, teams, projects, auditLogs, cancelledRegistrations] = await Promise.all([
      getPortalReadiness(),
      prisma.team.findMany({
        orderBy: { teamNumber: "asc" },
        include: {
          students: { orderBy: { slotOrder: "asc" } },
          activeReservation: {
            include: {
              registration: true,
              project: true,
            },
          },
        },
      }),
      prisma.project.findMany({
        orderBy: { projectNumber: "asc" },
        include: {
          activeReservation: {
            include: {
              team: { select: { teamNumber: true, group: true } },
            },
          },
        },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          admin: { select: { name: true, email: true } },
        },
      }),
      prisma.registration.findMany({
        where: { status: "Cancelled" },
        orderBy: { cancelledAt: "desc" },
        take: 50,
        include: {
          team: { select: { teamNumber: true, group: true } },
          project: { select: { projectNumber: true, title: true } },
        },
      }),
    ]);

    const totalStudents = teams.reduce((sum, t) => sum + t.students.length, 0);
    const registeredTeams = teams.filter((t) => Boolean(t.activeReservation)).length;
    const selectedProjects = projects.filter((p) => Boolean(p.activeReservation)).length;

    return NextResponse.json({
      admin: {
        name: auth.session.name,
        email: auth.session.email,
      },
      portalReadiness: readiness,
      summary: {
        totalStudents,
        totalTeams: teams.length,
        totalProjects: projects.length,
        registeredTeams,
        pendingTeams: teams.length - registeredTeams,
        availableProjects: projects.length - selectedProjects,
        selectedProjects,
      },
      teams: teams.map((t) => ({
        id: t.id,
        teamNumber: t.teamNumber,
        group: t.group,
        expectedMemberCount: t.expectedMemberCount,
        status: t.activeReservation ? "Registered" : "Pending",
        students: t.students.map((s) => ({
          id: s.id,
          slotOrder: s.slotOrder,
          fullName: s.fullName,
          registrationNumber: s.registrationNumber,
          isVerified: s.isVerified,
        })),
        registration: t.activeReservation
          ? {
              id: t.activeReservation.registration.id,
              referenceCode: t.activeReservation.registration.referenceCode,
              status: t.activeReservation.registration.status,
              submittedAt: t.activeReservation.registration.submittedAt,
              updatedAt: t.activeReservation.registration.updatedAt,
              projectNumber: t.activeReservation.project.projectNumber,
              categoryCode: t.activeReservation.project.categoryCode,
              categoryName: t.activeReservation.project.categoryName,
              projectTitle: t.activeReservation.project.title,
              problemStatement: t.activeReservation.project.problemStatement,
            }
          : null,
      })),
      projects: projects.map((p) => ({
        id: p.id,
        projectNumber: p.projectNumber,
        categoryCode: p.categoryCode,
        categoryName: p.categoryName,
        title: p.title,
        problemStatement: p.problemStatement,
        status: p.activeReservation ? "Already Selected" : "Available",
        assignedTeamNumber: p.activeReservation?.team.teamNumber ?? null,
      })),
      cancelledRegistrations: cancelledRegistrations.map((c) => ({
        id: c.id,
        referenceCode: c.referenceCode,
        teamNumber: c.team.teamNumber,
        group: c.team.group,
        projectNumber: c.project.projectNumber,
        projectTitle: c.project.title,
        submittedAt: c.submittedAt,
        cancelledAt: c.cancelledAt,
        cancelledReason: c.cancelledReason,
      })),
      auditLogs: auditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        entity: log.entity,
        entityId: log.entityId,
        reason: log.reason,
        details: log.details,
        createdAt: log.createdAt,
        adminName: log.admin?.name ?? "System",
        adminEmail: log.admin?.email ?? "",
      })),
    });
  } catch (error) {
    console.error("Admin overview error:", error);
    return NextResponse.json(
      { error: "Unable to load administrator dashboard data." },
      { status: 500 }
    );
  }
}
