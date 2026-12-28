import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { INACTIVE_STUDENTS, OFFICIAL_PROJECTS, OFFICIAL_TEAMS } from "../src/data/seedData";

export async function seedDatabase(prisma: PrismaClient) {
  // 1. Seed 19 official teams and 53 active students.
  // Students are matched by register number so a roster correction can move a
  // student to a new team without renaming or duplicating anyone.
  const teamsByNumber = new Map<number, { id: number }>();
  await prisma.$transaction(
    async (tx) => {
      const registeredTeams = await tx.team.findMany({
        where: { activeReservation: { isNot: null } },
        include: {
          students: { orderBy: { slotOrder: "asc" } },
          activeReservation: { include: { registration: true } },
        },
      });
      for (const current of registeredTeams) {
        const next = OFFICIAL_TEAMS.find((team) => team.teamNumber === current.teamNumber);
        const before = current.students.map((s) => s.fullName).sort().join(", ");
        const after = (next?.members ?? []).map((m) => m.fullName).sort().join(", ");
        if (next && before === after && next.group === current.group) continue;

        const registration = current.activeReservation!.registration;
        await tx.auditLog.create({
          data: {
            action: "ROSTER_CHANGE_REVIEW",
            entity: "Registration",
            entityId: registration.id,
            reason: `Team ${String(current.teamNumber).padStart(2, "0")} membership changed while registration ${registration.referenceCode} was active. Admin review required.`,
            details: JSON.stringify({ teamNumber: current.teamNumber, previousMembers: before, newMembers: after }),
          },
        });
        console.warn(`Admin review required: active registration ${registration.referenceCode} conflicts with the updated roster.`);
      }

      for (const teamData of OFFICIAL_TEAMS) {
        const team = await tx.team.upsert({
          where: { teamNumber: teamData.teamNumber },
          update: {
            group: teamData.group,
            expectedMemberCount: teamData.expectedMemberCount,
          },
          create: {
            teamNumber: teamData.teamNumber,
            group: teamData.group,
            expectedMemberCount: teamData.expectedMemberCount,
          },
        });
        teamsByNumber.set(teamData.teamNumber, team);
      }

      const existingStudents = await tx.student.findMany();
      // Park every current student on a unique temporary slot so team/slot swaps
      // cannot collide with the unique (teamId, slotOrder) constraint.
      for (const student of existingStudents) {
        await tx.student.update({
          where: { id: student.id },
          data: { slotOrder: 1000 + student.id },
        });
      }

      const claimedStudentIds = new Set<number>();
      const studentsByReg = new Map(
        existingStudents
          .filter((student) => student.registrationNumber)
          .map((student) => [student.registrationNumber as string, student])
      );
      const studentsByName = new Map(existingStudents.map((student) => [student.fullName, student]));

      for (const teamData of OFFICIAL_TEAMS) {
        const team = teamsByNumber.get(teamData.teamNumber);
        if (!team) {
          throw new Error(`Official team ${teamData.teamNumber} was not created.`);
        }

        for (const member of teamData.members) {
          const existing =
            (member.registrationNumber ? studentsByReg.get(member.registrationNumber) : undefined) ??
            studentsByName.get(member.fullName);

          if (existing && !claimedStudentIds.has(existing.id)) {
            claimedStudentIds.add(existing.id);
            await tx.student.update({
              where: { id: existing.id },
              data: {
                teamId: team.id,
                slotOrder: member.slotOrder,
                fullName: member.fullName,
                ...(existing.registrationNumber === null && member.registrationNumber !== null
                  ? {
                      registrationNumber: member.registrationNumber,
                      isVerified: true,
                    }
                  : {}),
              },
            });
          } else {
            const created = await tx.student.create({
              data: {
                teamId: team.id,
                slotOrder: member.slotOrder,
                fullName: member.fullName,
                registrationNumber: member.registrationNumber,
                isVerified: member.registrationNumber !== null,
              },
            });
            claimedStudentIds.add(created.id);
          }
        }
      }

      for (const inactive of INACTIVE_STUDENTS) {
        const record = studentsByReg.get(inactive.registrationNumber) ?? studentsByName.get(inactive.fullName);
        if (!record || claimedStudentIds.has(record.id)) continue;
        await tx.student.delete({ where: { id: record.id } });
        await tx.auditLog.create({
          data: {
            action: "DEACTIVATE_STUDENT",
            entity: "Student",
            entityId: String(record.id),
            reason: `${record.fullName} marked inactive for this capstone (${inactive.reason}).`,
            details: JSON.stringify({
              fullName: record.fullName,
              registrationNumber: record.registrationNumber,
              group: inactive.group,
              status: inactive.status,
            }),
          },
        });
      }

      const leftoverStudents = await tx.student.findMany({
        where: { id: { notIn: [...claimedStudentIds] } },
      });
      if (leftoverStudents.length > 0) {
        throw new Error(
          `Roster sync left ${leftoverStudents.length} unmatched student record(s): ${leftoverStudents
            .map((student) => student.fullName)
            .join(", ")}`
        );
      }
    },
    { timeout: 60000 }
  );

  // 2. Seed 19 official capstone problem statements
  for (const projectData of OFFICIAL_PROJECTS) {
    await prisma.project.upsert({
      where: { projectNumber: projectData.projectNumber },
      update: {
        categoryCode: projectData.categoryCode,
        categoryName: projectData.categoryName,
        title: projectData.title,
        problemStatement: projectData.problemStatement,
      },
      create: {
        projectNumber: projectData.projectNumber,
        categoryCode: projectData.categoryCode,
        categoryName: projectData.categoryName,
        title: projectData.title,
        problemStatement: projectData.problemStatement,
        status: "Available",
      },
    });
  }

  // 3. Seed default admin user from environment variables
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@raamtech.com").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || "RAAM Academy Administrator";

  const existingAdmin = await prisma.adminUser.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    if (!adminPassword) {
      throw new Error("ADMIN_PASSWORD environment variable must be set to create the admin user.");
    }
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.adminUser.create({
      data: {
        email: adminEmail,
        name: adminName,
        passwordHash,
        role: "ADMIN",
      },
    });
  }
}

async function main() {
  const prisma = new PrismaClient();
  try {
    await seedDatabase(prisma);
    const [teamCount, studentCount, projectCount, unverifiedCount] = await Promise.all([
      prisma.team.count(),
      prisma.student.count(),
      prisma.project.count(),
      prisma.student.count({ where: { OR: [{ registrationNumber: null }, { isVerified: false }] } }),
    ]);
    console.log(
      `Seeded RAAM Academy Portal: ${teamCount} teams, ${studentCount} students (${unverifiedCount} pending lateral-entry verification), ${projectCount} projects.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

// Run when executed directly via `tsx prisma/seed.ts`
const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, "/").endsWith("prisma/seed.ts");

if (isDirectExecution) {
  main().catch((err) => {
    console.error("Failed to seed database:", err);
    process.exit(1);
  });
}
