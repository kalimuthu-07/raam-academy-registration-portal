import { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { prisma as defaultPrisma } from "./db";

export const registrationSubmissionSchema = z.object({
  teamNumber: z.number().int().min(1).max(19),
  projectNumber: z.number().int().min(1).max(19),
  confirmed: z.literal(true, {
    errorMap: () => ({
      message: "You must confirm that the selected team members and project details are correct.",
    }),
  }),
  members: z
    .array(
      z.object({
        slotOrder: z.number().int().min(1).max(3),
        fullName: z.string().trim().min(1).max(120),
        registrationNumber: z
          .string()
          .trim()
          .min(1, "Register number is required.")
          .max(32, "Register number is too long."),
      })
    )
    .min(2)
    .max(3),
});

export type RegistrationSubmissionInput = z.infer<typeof registrationSubmissionSchema>;

export class RegistrationError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "RegistrationError";
    this.status = status;
    this.code = code;
  }
}

export function normalizeRegNumber(value: string): string {
  return value.trim().replace(/\s+/g, "").toUpperCase();
}

export function normalizeStudentName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toUpperCase();
}

export function formatTeamLabel(teamNumber: number): string {
  return `Team ${String(teamNumber).padStart(2, "0")}`;
}

export function formatProjectLabel(projectNumber: number): string {
  return `P${String(projectNumber).padStart(2, "0")}`;
}

export async function getPortalReadiness(client: PrismaClient = defaultPrisma) {
  const unverifiedStudents = await client.student.findMany({
    where: {
      OR: [{ registrationNumber: null }, { isVerified: false }],
    },
    include: {
      team: {
        select: { teamNumber: true, group: true },
      },
    },
    orderBy: [{ team: { teamNumber: "asc" } }, { slotOrder: "asc" }],
  });

  return {
    isOpen: unverifiedStudents.length === 0,
    unverifiedCount: unverifiedStudents.length,
    unverifiedStudents: unverifiedStudents.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      teamNumber: s.team.teamNumber,
      group: s.team.group,
      slotOrder: s.slotOrder,
    })),
  };
}

function buildReferenceCode(teamNumber: number, projectNumber: number): string {
  const t = String(teamNumber).padStart(2, "0");
  const p = String(projectNumber).padStart(2, "0");
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `RAAM-2026-T${t}-P${p}-${suffix}`;
}

function isUniqueConstraintError(err: unknown): { isUnique: boolean; targets: string[] } {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    const rawTarget = err.meta?.target;
    const targets = Array.isArray(rawTarget)
      ? rawTarget.map(String)
      : typeof rawTarget === "string"
        ? [rawTarget]
        : [];
    return { isUnique: true, targets };
  }
  return { isUnique: false, targets: [] };
}

/**
 * Atomically validates and submits a team's project registration.
 * Locks both the team and the problem statement in a single database transaction
 * backed by database-level UNIQUE constraints on ProjectReservation(teamId) and ProjectReservation(projectId).
 */
export async function submitTeamRegistration(
  rawInput: unknown,
  client: PrismaClient = defaultPrisma
) {
  const parsed = registrationSubmissionSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new RegistrationError(
      firstIssue?.message || "Invalid registration details supplied.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const input = parsed.data;

  // Check duplicate registration numbers inside the submitted payload
  const submittedRegSet = new Set<string>();
  for (const m of input.members) {
    const norm = normalizeRegNumber(m.registrationNumber);
    if (!/^[A-Z0-9-]+$/.test(norm)) {
      throw new RegistrationError(
        `Invalid register number format for ${m.fullName}. Only alphanumeric characters are allowed.`,
        400,
        "INVALID_REG_FORMAT"
      );
    }
    if (submittedRegSet.has(norm)) {
      throw new RegistrationError(
        `Duplicate register number detected (${norm}). Every team member must have a unique register number.`,
        400,
        "DUPLICATE_REG_IN_PAYLOAD"
      );
    }
    submittedRegSet.add(norm);
  }

  // Run inside an atomic transaction
  try {
    const result = await client.$transaction(async (tx) => {
      // 1. Gate: ensure all 53 active students have verified register numbers before registration is enabled
      const missingCount = await tx.student.count({
        where: {
          OR: [{ registrationNumber: null }, { isVerified: false }],
        },
      });
      if (missingCount > 0) {
        throw new RegistrationError(
          `Student registration is not open yet. ${missingCount} lateral-entry register number(s) are pending administrator verification.`,
          423,
          "ROSTER_PENDING_VERIFICATION"
        );
      }

      // 2. Load the authoritative team and its exact approved members
      const team = await tx.team.findUnique({
        where: { teamNumber: input.teamNumber },
        include: {
          students: { orderBy: { slotOrder: "asc" } },
          activeReservation: true,
        },
      });

      if (!team) {
        throw new RegistrationError("Invalid team number selected.", 400, "INVALID_TEAM");
      }

      if (team.activeReservation) {
        throw new RegistrationError(
          `${formatTeamLabel(team.teamNumber)} has already registered a problem statement. Duplicate team registrations are not permitted.`,
          409,
          "TEAM_ALREADY_REGISTERED"
        );
      }

      // 3. Strictly validate submitted member list against official seeded roster
      if (
        input.members.length !== team.expectedMemberCount ||
        team.students.length !== team.expectedMemberCount
      ) {
        throw new RegistrationError(
          `${formatTeamLabel(team.teamNumber)} requires exactly ${team.expectedMemberCount} approved member(s).`,
          400,
          "MEMBER_COUNT_MISMATCH"
        );
      }

      const sortedSubmitted = [...input.members].sort((a, b) => a.slotOrder - b.slotOrder);
      const officialBySlot = new Map(team.students.map((s) => [s.slotOrder, s]));

      for (const submitted of sortedSubmitted) {
        const official = officialBySlot.get(submitted.slotOrder);
        if (!official) {
          throw new RegistrationError(
            `Member slot ${submitted.slotOrder} does not exist for ${formatTeamLabel(team.teamNumber)}.`,
            400,
            "INVALID_MEMBER_SLOT"
          );
        }

        if (normalizeStudentName(submitted.fullName) !== normalizeStudentName(official.fullName)) {
          throw new RegistrationError(
            `Student name mismatch for slot ${submitted.slotOrder}. Team membership is fixed to the official RAAM Academy roster.`,
            400,
            "MEMBER_NAME_MISMATCH"
          );
        }

        const expectedReg = official.registrationNumber
          ? normalizeRegNumber(official.registrationNumber)
          : null;
        const providedReg = normalizeRegNumber(submitted.registrationNumber);

        if (!expectedReg || providedReg !== expectedReg) {
          // Check if the supplied register number actually belongs to another team to provide a clear error
          const otherStudent = await tx.student.findUnique({
            where: { registrationNumber: providedReg },
            include: { team: { select: { teamNumber: true } } },
          });
          if (otherStudent && otherStudent.teamId !== team.id) {
            throw new RegistrationError(
              `Register number ${providedReg} belongs to ${formatTeamLabel(otherStudent.team.teamNumber)}, not ${formatTeamLabel(team.teamNumber)}. Students cannot register under another team.`,
              400,
              "STUDENT_WRONG_TEAM"
            );
          }

          throw new RegistrationError(
            `Register number for ${official.fullName} does not match the official RAAM Academy roster. Please verify and try again.`,
            400,
            "INVALID_REGISTER_NUMBER"
          );
        }
      }

      // 4. Validate requested problem statement
      const project = await tx.project.findUnique({
        where: { projectNumber: input.projectNumber },
        include: { activeReservation: true },
      });

      if (!project) {
        throw new RegistrationError("Invalid problem statement selected.", 400, "INVALID_PROJECT");
      }

      if (project.activeReservation || project.status !== "Available") {
        throw new RegistrationError(
          "This problem statement has just been selected. Please choose another available problem.",
          409,
          "PROJECT_ALREADY_SELECTED"
        );
      }

      // 5. Create registration + atomic lock row (unique on teamId & projectId) + mark project Selected
      const referenceCode = buildReferenceCode(team.teamNumber, project.projectNumber);

      const registration = await tx.registration.create({
        data: {
          referenceCode,
          teamId: team.id,
          projectId: project.id,
          status: "Registered",
        },
      });

      await tx.projectReservation.create({
        data: {
          registrationId: registration.id,
          teamId: team.id,
          projectId: project.id,
        },
      });

      await tx.project.update({
        where: { id: project.id },
        data: { status: "Selected" },
      });

      return {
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
      };
    });

    return result;
  } catch (err) {
    if (err instanceof RegistrationError) {
      throw err;
    }

    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034") {
      throw new RegistrationError(
        "This registration conflicts with another submission. Please refresh and try again.",
        409,
        "RESERVATION_CONFLICT"
      );
    }

    const { isUnique, targets } = isUniqueConstraintError(err);
    if (isUnique) {
      if (targets.some((t) => t.toLowerCase().includes("project"))) {
        throw new RegistrationError(
          "This problem statement has just been selected. Please choose another available problem.",
          409,
          "PROJECT_ALREADY_SELECTED"
        );
      }
      if (targets.some((t) => t.toLowerCase().includes("team"))) {
        throw new RegistrationError(
          `${formatTeamLabel(input.teamNumber)} has already registered a problem statement.`,
          409,
          "TEAM_ALREADY_REGISTERED"
        );
      }
      throw new RegistrationError(
        "This registration conflicts with an existing reservation. Please refresh and try again.",
        409,
        "RESERVATION_CONFLICT"
      );
    }

    throw err;
  }
}
