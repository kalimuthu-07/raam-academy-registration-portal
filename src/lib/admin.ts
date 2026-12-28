import { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { prisma as defaultPrisma } from "./db";
import { normalizeRegNumber } from "./registration";

export class AdminActionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "AdminActionError";
    this.status = status;
  }
}

export const verifyStudentSchema = z.object({
  registrationNumber: z
    .string()
    .trim()
    .min(4, "Register number must be at least 4 characters.")
    .max(32, "Register number is too long.")
    .regex(/^[A-Za-z0-9-]+$/, "Register number may only contain letters, digits, and hyphens."),
  reason: z.string().trim().max(300).optional(),
});

export const cancelRegistrationSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a short reason for cancelling/reopening this registration.")
    .max(300),
});

export const correctRegistrationSchema = z.object({
  newProjectNumber: z.number().int().min(1).max(19),
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a reason for correcting this registration.")
    .max(300),
});

export async function updateStudentRegisterNumber(
  studentId: number,
  rawInput: unknown,
  adminId: number,
  client: PrismaClient = defaultPrisma
) {
  const parsed = verifyStudentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AdminActionError(parsed.error.issues[0]?.message || "Invalid register number.", 400);
  }

  const normalizedReg = normalizeRegNumber(parsed.data.registrationNumber);
  const reason = parsed.data.reason || "Verified official lateral-entry register number";

  try {
    return await client.$transaction(async (tx) => {
      const student = await tx.student.findUnique({
        where: { id: studentId },
        include: { team: { select: { teamNumber: true } } },
      });

      if (!student) {
        throw new AdminActionError("Student record not found.", 404);
      }

      const duplicate = await tx.student.findUnique({
        where: { registrationNumber: normalizedReg },
        include: { team: { select: { teamNumber: true } } },
      });

      if (duplicate && duplicate.id !== student.id) {
        throw new AdminActionError(
          `Register number ${normalizedReg} is already assigned to ${duplicate.fullName} (Team ${String(duplicate.team.teamNumber).padStart(2, "0")}).`,
          409
        );
      }

      const previousReg = student.registrationNumber;

      const updated = await tx.student.update({
        where: { id: student.id },
        data: {
          registrationNumber: normalizedReg,
          isVerified: true,
        },
        include: { team: { select: { teamNumber: true, group: true } } },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: "VERIFY_STUDENT_REG_NO",
          entity: "Student",
          entityId: String(student.id),
          reason,
          details: JSON.stringify({
            studentName: student.fullName,
            teamNumber: student.team.teamNumber,
            previousRegistrationNumber: previousReg,
            newRegistrationNumber: normalizedReg,
          }),
        },
      });

      return updated;
    });
  } catch (err) {
    if (err instanceof AdminActionError) throw err;
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AdminActionError(
        `Register number ${normalizedReg} is already assigned to another student.`,
        409
      );
    }
    throw err;
  }
}

// Serialize overlapping admin cancel/correct actions on the same registration.
async function lockRegistrationRow(tx: Prisma.TransactionClient, registrationId: string) {
  await tx.$queryRaw`SELECT id FROM "Registration" WHERE id = ${registrationId} FOR UPDATE`;
}

export async function cancelTeamRegistration(
  registrationId: string,
  rawInput: unknown,
  adminId: number,
  client: PrismaClient = defaultPrisma
) {
  const parsed = cancelRegistrationSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AdminActionError(parsed.error.issues[0]?.message || "Cancellation reason is required.", 400);
  }

  return client.$transaction(async (tx) => {
    await lockRegistrationRow(tx, registrationId);
    const registration = await tx.registration.findUnique({
      where: { id: registrationId },
      include: {
        team: { select: { id: true, teamNumber: true } },
        project: { select: { id: true, projectNumber: true, title: true } },
        activeReservation: true,
      },
    });

    if (!registration) {
      throw new AdminActionError("Registration record not found.", 404);
    }

    if (registration.status !== "Registered" || !registration.activeReservation) {
      throw new AdminActionError("This registration is already cancelled.", 409);
    }

    // 1. Delete atomic reservation lock (frees both team and project)
    await tx.projectReservation.delete({
      where: { id: registration.activeReservation.id },
    });

    // 2. Mark registration Cancelled
    const updated = await tx.registration.update({
      where: { id: registration.id },
      data: {
        status: "Cancelled",
        cancelledAt: new Date(),
        cancelledReason: parsed.data.reason,
      },
    });

    // 3. Reopen the problem statement
    await tx.project.update({
      where: { id: registration.projectId },
      data: { status: "Available" },
    });

    // 4. Write audit log
    await tx.auditLog.create({
      data: {
        adminId,
        action: "CANCEL_REGISTRATION",
        entity: "Registration",
        entityId: registration.id,
        reason: parsed.data.reason,
        details: JSON.stringify({
          referenceCode: registration.referenceCode,
          teamNumber: registration.team.teamNumber,
          projectNumber: registration.project.projectNumber,
          projectTitle: registration.project.title,
        }),
      },
    });

    return updated;
  });
}

export async function correctTeamRegistration(
  registrationId: string,
  rawInput: unknown,
  adminId: number,
  client: PrismaClient = defaultPrisma
) {
  const parsed = correctRegistrationSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AdminActionError(parsed.error.issues[0]?.message || "Invalid correction request.", 400);
  }

  try {
    return await client.$transaction(async (tx) => {
      await lockRegistrationRow(tx, registrationId);
      const registration = await tx.registration.findUnique({
        where: { id: registrationId },
        include: {
          team: { select: { id: true, teamNumber: true } },
          project: { select: { id: true, projectNumber: true, title: true } },
          activeReservation: true,
        },
      });

      if (!registration || registration.status !== "Registered" || !registration.activeReservation) {
        throw new AdminActionError("Active registration not found.", 404);
      }

      const newProject = await tx.project.findUnique({
        where: { projectNumber: parsed.data.newProjectNumber },
        include: { activeReservation: true },
      });

      if (!newProject) {
        throw new AdminActionError("Selected replacement project does not exist.", 404);
      }

      if (newProject.id === registration.projectId) {
        throw new AdminActionError("The team is already assigned to this project.", 400);
      }

      if (newProject.activeReservation || newProject.status !== "Available") {
        throw new AdminActionError(
          `Project ${String(newProject.projectNumber).padStart(2, "0")} (${newProject.title}) is already selected by another team.`,
          409
        );
      }

      // Atomically swap reservation to new project
      await tx.projectReservation.update({
        where: { id: registration.activeReservation.id },
        data: {
          projectId: newProject.id,
          reservedAt: new Date(),
        },
      });

      // Release old project and lock new project
      await tx.project.update({
        where: { id: registration.projectId },
        data: { status: "Available" },
      });

      await tx.project.update({
        where: { id: newProject.id },
        data: { status: "Selected" },
      });

      const updated = await tx.registration.update({
        where: { id: registration.id },
        data: {
          projectId: newProject.id,
        },
        include: {
          project: true,
          team: true,
        },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: "CORRECT_REGISTRATION",
          entity: "Registration",
          entityId: registration.id,
          reason: parsed.data.reason,
          details: JSON.stringify({
            referenceCode: registration.referenceCode,
            teamNumber: registration.team.teamNumber,
            oldProjectNumber: registration.project.projectNumber,
            oldProjectTitle: registration.project.title,
            newProjectNumber: newProject.projectNumber,
            newProjectTitle: newProject.title,
          }),
        },
      });

      return updated;
    });
  } catch (err) {
    if (err instanceof AdminActionError) throw err;
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AdminActionError("The replacement project is already reserved by another team.", 409);
    }
    throw err;
  }
}
