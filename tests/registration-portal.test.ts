import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import EmbeddedPostgres from "embedded-postgres";
import ExcelJS from "exceljs";
import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "../prisma/seed";
import {
  getPortalReadiness,
  RegistrationError,
  submitTeamRegistration,
} from "../src/lib/registration";
import {
  cancelTeamRegistration,
  correctTeamRegistration,
  updateStudentRegisterNumber,
} from "../src/lib/admin";
import { buildRegistrationsWorkbook } from "../src/lib/excel";
import { createSessionToken, verifySessionToken } from "../src/lib/auth";
import { beginLoginAttempt, clearLoginAttempts } from "../src/lib/rateLimit";

// Tests always run against a throwaway local PostgreSQL server.
const TEST_DB_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "raam-test-pg-"));
const TEST_DB_PORT = 55432 + Math.floor(Math.random() * 1000);
const TEST_DB_URL = `postgresql://postgres:test@127.0.0.1:${TEST_DB_PORT}/postgres`;
const pg = new EmbeddedPostgres({
  databaseDir: path.join(TEST_DB_DIR, "data"),
  user: "postgres",
  password: "test",
  port: TEST_DB_PORT,
  persistent: false,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: () => {},
});

let prisma: PrismaClient;
let adminId: number;

async function getTeamMembersPayload(teamNumber: number) {
  const team = await prisma.team.findUniqueOrThrow({
    where: { teamNumber },
    include: { students: { orderBy: { slotOrder: "asc" } } },
  });
  return team.students.map((s) => ({
    slotOrder: s.slotOrder,
    fullName: s.fullName,
    registrationNumber: s.registrationNumber ?? "",
  }));
}

beforeAll(async () => {
  process.env.DATABASE_URL = TEST_DB_URL;
  process.env.DIRECT_URL = TEST_DB_URL;
  process.env.SESSION_SECRET = "test_raam_academy_session_secret_key_for_vitest_suite_2026";
  process.env.ADMIN_EMAIL = "admin@raamtech.com";
  process.env.ADMIN_PASSWORD = "Test_Admin_Password_2026!";

  await pg.initialise();
  await pg.start();

  execSync("npx prisma migrate deploy", {
    cwd: path.resolve(__dirname, ".."),
    env: { ...process.env, DATABASE_URL: TEST_DB_URL, DIRECT_URL: TEST_DB_URL },
    stdio: "pipe",
  });

  prisma = new PrismaClient({ datasources: { db: { url: TEST_DB_URL } } });
  await seedDatabase(prisma);

  const admin = await prisma.adminUser.findFirstOrThrow();
  adminId = admin.id;
});

afterAll(async () => {
  if (prisma) {
    await prisma.$disconnect();
  }
  await pg.stop();
  fs.rmSync(TEST_DB_DIR, { recursive: true, force: true, maxRetries: 5 });
});

describe("RAAM Academy Final Project Registration Portal — Full Acceptance Suite", () => {
  it("TEST 12 & Roster Integrity: seeds 19 teams, 53 verified students (34 Boys, 19 Girls), and 19 projects", async () => {
    const [teams, students, projects, readiness] = await Promise.all([
      prisma.team.findMany({ include: { students: true }, orderBy: { teamNumber: "asc" } }),
      prisma.student.findMany(),
      prisma.project.findMany({ orderBy: { projectNumber: "asc" } }),
      getPortalReadiness(prisma),
    ]);

    expect(teams).toHaveLength(19);
    expect(students).toHaveLength(53);
    expect(projects).toHaveLength(19);

    const boysTeams = teams.filter((t) => t.group === "Boys");
    const girlsTeams = teams.filter((t) => t.group === "Girls");
    expect(boysTeams).toHaveLength(12);
    expect(girlsTeams).toHaveLength(7);

    const boysCount = boysTeams.reduce((sum, t) => sum + t.students.length, 0);
    const girlsCount = girlsTeams.reduce((sum, t) => sum + t.students.length, 0);
    expect(boysCount).toBe(34);
    expect(girlsCount).toBe(19);

    // TEST 3 & TEST 4: 2-member teams are 3, 12, 14, 17; all others are 3-member teams
    const twoMemberTeams = teams.filter((t) => t.expectedMemberCount === 2).map((t) => t.teamNumber);
    const threeMemberTeams = teams.filter((t) => t.expectedMemberCount === 3).map((t) => t.teamNumber);
    expect(twoMemberTeams).toEqual([3, 12, 14, 17]);
    expect(threeMemberTeams).toHaveLength(15);
    for (const t of teams) {
      expect(t.students.length).toBe(t.expectedMemberCount);
    }

    expect(boysTeams.map((t) => t.teamNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(girlsTeams.map((t) => t.teamNumber)).toEqual([13, 14, 15, 16, 17, 18, 19]);

    const roster = teams.map((team) =>
      team.students
        .slice()
        .sort((a, b) => a.slotOrder - b.slotOrder)
        .map((student) => student.fullName)
    );
    expect(roster).toEqual([
      ["SRI VARSAN P S", "SUNDARABALAN S P", "VISHAL M"],
      ["SAGAR M", "SANTHOSH KUMAR K M", "SANDEEPKUMAR M"],
      ["SATHISH N P", "SANJAYKUMAR C K"],
      ["SANTHOSH B", "SANTHOSHKUMARAN K", "SARAVANAVEL M"],
      ["SYED MOHAMMED M", "THAMEEM ANSHARI S", "VENU KARTHIKEYAN K"],
      ["SATHISHKUMAR B E", "SHRISUTHAN K", "SIVABALAN B"],
      ["PRAGATHEESWARAN M", "K. V. VISHAL", "THARUN S"],
      ["TARUN KRISHNA T", "SRIDESHWARAN A", "VIKRAM M"],
      ["PARTHA SARATHI P", "PRASANNAVENKATESAN D J", "PRAVEEN S"],
      ["VIJAYPANDI D", "VIGNESH M", "THARUN K"],
      ["VARUNRAJ S", "VISHWAJITH P R", "THARUN AMBETH S"],
      ["SATHISH M", "UDHAYAMOORTHY V"],
      ["SHAHANA SRI V", "RAKSHANA SHRI K", "VISHALI GANGATHARAN L G"],
      ["SOWMIYA SRI A V N", "SRUTHI K"],
      ["S. SAHANA", "SRIDEVI K M", "SRI KAVITHA G"],
      ["SRIKAMALIDEVI T G", "VARSHINI SONA P S", "RAJESHWARI G R"],
      ["POORNIMA G S", "UBASHREE E"],
      ["SWETHA T R S", "SHAVITHA ESWARI S", "S. SWATHI SREE"],
      ["SWATHI K", "SRIJEYANANTHINI N", "SANTHOSHI B R"],
    ]);

    const assignedNames = students.map((student) => student.fullName);
    expect(new Set(assignedNames).size).toBe(53);
    const assignedRegs = students.map((student) => student.registrationNumber);
    expect(new Set(assignedRegs).size).toBe(53);
    expect(assignedNames).not.toContain("PUVANESH S");
    expect(assignedRegs).not.toContain("910625103061");

    // All 53 active students are verified, including the 3 official lateral-entry register numbers
    expect(readiness.isOpen).toBe(true);
    expect(readiness.unverifiedCount).toBe(0);

    const byName = new Map(students.map((s) => [s.fullName, s.registrationNumber]));
    expect(byName.get("K. V. VISHAL")).toBe("910625103305");
    expect(byName.get("S. SAHANA")).toBe("910625103303");
    expect(byName.get("S. SWATHI SREE")).toBe("910625103304");
  });

  it("Blocks registration when any student is unverified, and opens after admin verification with audit log", async () => {
    const vishal = await prisma.student.findFirstOrThrow({
      where: { fullName: "K. V. VISHAL" },
    });

    // Temporarily mark one student pending verification to test the safety gate
    await prisma.student.update({
      where: { id: vishal.id },
      data: { registrationNumber: null, isVerified: false },
    });

    const team1Members = await getTeamMembersPayload(1);
    await expect(
      submitTeamRegistration(
        { teamNumber: 1, projectNumber: 1, confirmed: true, members: team1Members },
        prisma
      )
    ).rejects.toMatchObject({ status: 423, code: "ROSTER_PENDING_VERIFICATION" });

    // Admin verifies K. V. VISHAL back to official lateral-entry register number
    await updateStudentRegisterNumber(
      vishal.id,
      { registrationNumber: "910625103305", reason: "Verified official lateral-entry register number" },
      adminId,
      prisma
    );

    const readiness = await getPortalReadiness(prisma);
    expect(readiness.isOpen).toBe(true);
    expect(readiness.unverifiedCount).toBe(0);

    const logs = await prisma.auditLog.findMany({ where: { action: "VERIFY_STUDENT_REG_NO" } });
    expect(logs).toHaveLength(1);
  });

  it("TEST 1 & TEST 4: Team 01 (3-member team) successfully registers for Project 01", async () => {
    const members = await getTeamMembersPayload(1);
    expect(members).toHaveLength(3);

    const receipt = await submitTeamRegistration(
      { teamNumber: 1, projectNumber: 1, confirmed: true, members },
      prisma
    );

    expect(receipt.team.teamNumber).toBe(1);
    expect(receipt.team.members).toHaveLength(3);
    expect(receipt.project.projectNumber).toBe(1);
    expect(receipt.status).toBe("Registered");

    const project = await prisma.project.findUniqueOrThrow({ where: { projectNumber: 1 } });
    expect(project.status).toBe("Selected");
  });

  it("TEST 2: Team 02 attempting to select already-reserved Project 01 is rejected with 409", async () => {
    const members = await getTeamMembersPayload(2);
    await expect(
      submitTeamRegistration(
        { teamNumber: 2, projectNumber: 1, confirmed: true, members },
        prisma
      )
    ).rejects.toMatchObject({ status: 409, code: "PROJECT_ALREADY_SELECTED" });

    // Team 02 must remain unlocked after failure
    const team2 = await prisma.team.findUniqueOrThrow({
      where: { teamNumber: 2 },
      include: { activeReservation: true },
    });
    expect(team2.activeReservation).toBeNull();
  });

  it("TEST 3: Two-member team (Team 12) registers with exactly 2 members and rejects an extra 3rd member", async () => {
    const members = await getTeamMembersPayload(12);
    expect(members).toHaveLength(2);

    // Reject if a 3rd member is injected
    await expect(
      submitTeamRegistration(
        {
          teamNumber: 12,
          projectNumber: 12,
          confirmed: true,
          members: [
            ...members,
            { slotOrder: 3, fullName: "FAKE STUDENT", registrationNumber: "910625103999" },
          ],
        },
        prisma
      )
    ).rejects.toMatchObject({ status: 400, code: "MEMBER_COUNT_MISMATCH" });

    // Succeeds with exact 2 members
    const receipt = await submitTeamRegistration(
      { teamNumber: 12, projectNumber: 12, confirmed: true, members },
      prisma
    );
    expect(receipt.team.expectedMemberCount).toBe(2);
    expect(receipt.team.members).toHaveLength(2);
  });

  it("TEST 5: Rejects wrong register number, another team's register number, and duplicate register numbers", async () => {
    const members = await getTeamMembersPayload(10);

    // Wrong register number
    await expect(
      submitTeamRegistration(
        {
          teamNumber: 10,
          projectNumber: 3,
          confirmed: true,
          members: [
            { ...members[0], registrationNumber: "910625109999" },
            members[1],
            members[2],
          ],
        },
        prisma
      )
    ).rejects.toMatchObject({ status: 400, code: "INVALID_REGISTER_NUMBER" });

    // Another team's register number (Team 01 member 1)
    await expect(
      submitTeamRegistration(
        {
          teamNumber: 10,
          projectNumber: 3,
          confirmed: true,
          members: [
            { ...members[0], registrationNumber: "910625103082" },
            members[1],
            members[2],
          ],
        },
        prisma
      )
    ).rejects.toMatchObject({ status: 400, code: "STUDENT_WRONG_TEAM" });

    // Duplicate register numbers inside submission
    await expect(
      submitTeamRegistration(
        {
          teamNumber: 10,
          projectNumber: 3,
          confirmed: true,
          members: [
            members[0],
            { ...members[1], registrationNumber: members[0].registrationNumber },
            members[2],
          ],
        },
        prisma
      )
    ).rejects.toMatchObject({ status: 400, code: "DUPLICATE_REG_IN_PAYLOAD" });

    // Inactive student cannot register
    await expect(
      submitTeamRegistration(
        {
          teamNumber: 10,
          projectNumber: 3,
          confirmed: true,
          members: [{ ...members[0], registrationNumber: "910625103061" }, members[1], members[2]],
        },
        prisma
      )
    ).rejects.toMatchObject({ status: 400, code: "INVALID_REGISTER_NUMBER" });

    // Project 03 must remain Available after rejected attempts
    const project3 = await prisma.project.findUniqueOrThrow({ where: { projectNumber: 3 } });
    expect(project3.status).toBe("Available");
  });

  it("TEST 6: Same team (Team 01) attempting to register a second time is blocked", async () => {
    const members = await getTeamMembersPayload(1);
    await expect(
      submitTeamRegistration(
        { teamNumber: 1, projectNumber: 2, confirmed: true, members },
        prisma
      )
    ).rejects.toMatchObject({ status: 409, code: "TEAM_ALREADY_REGISTERED" });
  });

  it("TEST 7: Simultaneous concurrent submissions for the same project allow EXACTLY ONE winner", async () => {
    const contendingTeams = [4, 5, 6, 7, 8];
    const payloads = await Promise.all(
      contendingTeams.map(async (teamNumber) => ({
        teamNumber,
        projectNumber: 5,
        confirmed: true as const,
        members: await getTeamMembersPayload(teamNumber),
      }))
    );

    const results = await Promise.allSettled(
      payloads.map((payload) => submitTeamRegistration(payload, prisma))
    );

    const successes = results.filter((r) => r.status === "fulfilled");
    const failures = results.filter((r) => r.status === "rejected");

    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(4);

    for (const fail of failures) {
      expect(fail.status).toBe("rejected");
      if (fail.status === "rejected") {
        expect(fail.reason).toBeInstanceOf(RegistrationError);
        expect((fail.reason as RegistrationError).status).toBe(409);
      }
    }

    const reservationsForProject5 = await prisma.projectReservation.count({
      where: { project: { projectNumber: 5 } },
    });
    expect(reservationsForProject5).toBe(1);
  });

  it("TEST 9: Excel export generates valid .xlsx with Team Summary, Members, and Availability sheets and blank 3rd-member cells for 2-member teams", async () => {
    const buffer = await buildRegistrationsWorkbook("complete", prisma);
    expect(buffer.byteLength).toBeGreaterThan(2000);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Team Summary",
      "Members",
      "Availability",
    ]);

    const teamSheet = wb.getWorksheet("Team Summary")!;
    expect(teamSheet.rowCount).toBe(20); // 1 header + 19 teams

    // Verify exact 12 column headers
    const headers = (teamSheet.getRow(1).values as string[]).slice(1, 13);
    expect(headers).toEqual([
      "Team Number",
      "Project Number",
      "Problem Statement",
      "Student 1 Name",
      "Student 1 Register Number",
      "Student 2 Name",
      "Student 2 Register Number",
      "Student 3 Name",
      "Student 3 Register Number",
      "Team Size",
      "Registration Date",
      "Registration Status",
    ]);

    // Row 2 is Team 01 (Registered for Project 01)
    const team1Row = teamSheet.getRow(2);
    expect(team1Row.getCell(1).value).toBe("Team 01");
    expect(team1Row.getCell(2).value).toBe("01");
    expect(team1Row.getCell(5).value).toBe("910625103082");
    expect(team1Row.getCell(12).value).toBe("Registered");

    // Row 13 is Team 12 (2-member team, Registered for Project 12, blank 3rd member columns)
    const team12Row = teamSheet.getRow(13);
    expect(team12Row.getCell(1).value).toBe("Team 12");
    expect(team12Row.getCell(2).value).toBe("12");
    expect(team12Row.getCell(8).value).toBe(""); // Student 3 Name blank
    expect(team12Row.getCell(9).value).toBe(""); // Student 3 Reg No blank
    expect(team12Row.getCell(10).value).toBe(2);

    // Members sheet has 1 header + 53 students
    const membersSheet = wb.getWorksheet("Members")!;
    expect(membersSheet.rowCount).toBe(54);

    // Availability sheet has 1 header + 19 projects
    const availabilitySheet = wb.getWorksheet("Availability")!;
    expect(availabilitySheet.rowCount).toBe(20);
  });

  it("TEST 8 & TEST 10: Admin cancels a registration -> project becomes Available again & audit log recorded; Admin correction swaps projects cleanly", async () => {
    const team1Reg = await prisma.registration.findFirstOrThrow({
      where: { team: { teamNumber: 1 }, status: "Registered" },
    });

    await cancelTeamRegistration(
      team1Reg.id,
      { reason: "Student requested reallocation approved by trainer" },
      adminId,
      prisma
    );

    const project1 = await prisma.project.findUniqueOrThrow({
      where: { projectNumber: 1 },
      include: { activeReservation: true },
    });
    expect(project1.status).toBe("Available");
    expect(project1.activeReservation).toBeNull();

    // Now Team 02 can claim Project 01!
    const team2Members = await getTeamMembersPayload(2);
    const team2Receipt = await submitTeamRegistration(
      { teamNumber: 2, projectNumber: 1, confirmed: true, members: team2Members },
      prisma
    );
    expect(team2Receipt.project.projectNumber).toBe(1);

    // Admin corrects Team 02 from Project 01 to Project 19
    await correctTeamRegistration(
      team2Receipt.id,
      { newProjectNumber: 19, reason: "Coordinator approved project reassignment" },
      adminId,
      prisma
    );

    const [p1After, p19After, cancelLogs, correctLogs] = await Promise.all([
      prisma.project.findUniqueOrThrow({ where: { projectNumber: 1 } }),
      prisma.project.findUniqueOrThrow({ where: { projectNumber: 19 } }),
      prisma.auditLog.findMany({ where: { action: "CANCEL_REGISTRATION" } }),
      prisma.auditLog.findMany({ where: { action: "CORRECT_REGISTRATION" } }),
    ]);

    expect(p1After.status).toBe("Available");
    expect(p19After.status).toBe("Selected");
    expect(cancelLogs).toHaveLength(1);
    expect(correctLogs).toHaveLength(1);
  });

  it("Rate-limits repeated admin login attempts and resets after success", async () => {
    const email = "admin@raamtech.com";
    const start = new Date();
    for (let i = 0; i < 5; i++) {
      expect((await beginLoginAttempt(email, "10.0.0.1", prisma, start)).allowed).toBe(true);
    }
    expect((await beginLoginAttempt(email, "10.0.0.1", prisma, start)).allowed).toBe(false);
    expect((await beginLoginAttempt(email, "10.0.0.2", prisma, start)).allowed).toBe(true);

    const later = new Date(start.getTime() + 16 * 60 * 1000);
    expect((await beginLoginAttempt(email, "10.0.0.1", prisma, later)).allowed).toBe(true);

    await clearLoginAttempts(email, "10.0.0.1", prisma);
    for (let i = 0; i < 5; i++) {
      expect((await beginLoginAttempt(email, "10.0.0.1", prisma, later)).allowed).toBe(true);
    }
  });

  it("TEST 11: Admin session token verification blocks invalid, empty, and tampered tokens", () => {
    expect(verifySessionToken(null)).toBeNull();
    expect(verifySessionToken("")).toBeNull();
    expect(verifySessionToken("fake.token")).toBeNull();

    const validToken = createSessionToken({
      adminId,
      email: "admin@raamtech.com",
      name: "Admin",
      role: "ADMIN",
    });
    const decoded = verifySessionToken(validToken);
    expect(decoded).not.toBeNull();
    expect(decoded?.email).toBe("admin@raamtech.com");

    // Tampered payload rejected
    const [payloadPart, sigPart] = validToken.split(".");
    const tampered = `${payloadPart}x.${sigPart}`;
    expect(verifySessionToken(tampered)).toBeNull();
  });
});
