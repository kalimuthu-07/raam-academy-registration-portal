import ExcelJS from "exceljs";
import { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "./db";

function formatTeamNum(n: number) {
  return `Team ${String(n).padStart(2, "0")}`;
}

function formatProjectNum(n: number | null) {
  if (n === null) return "";
  return String(n).padStart(2, "0");
}

function formatTimestamp(date: Date | null | undefined) {
  if (!date) return "";
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 26;
  row.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1A2B4A" },
    };
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = {
      bottom: { style: "medium", color: { argb: "FFC9A227" } },
    };
  });
}

export async function buildRegistrationsWorkbook(
  scope: "complete" | "students" = "complete",
  client: PrismaClient = defaultPrisma
): Promise<Buffer> {
  const [teams, projects] = await Promise.all([
    client.team.findMany({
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
    client.project.findMany({
      orderBy: { projectNumber: "asc" },
      include: {
        activeReservation: {
          include: {
            team: { select: { teamNumber: true } },
          },
        },
      },
    }),
  ]);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "RAAM Academy Training Division";
  workbook.created = new Date();

  if (scope === "complete") {
    // Sheet 1: Team Summary (exact 12 required columns + Group & Reference Code)
    const teamSheet = workbook.addWorksheet("Team Summary", {
      views: [{ state: "frozen", ySplit: 1 }],
    });

    teamSheet.columns = [
      { header: "Team Number", key: "teamNumber", width: 14 },
      { header: "Project Number", key: "projectNumber", width: 15 },
      { header: "Problem Statement", key: "problemStatement", width: 42 },
      { header: "Student 1 Name", key: "s1Name", width: 24 },
      { header: "Student 1 Register Number", key: "s1Reg", width: 22 },
      { header: "Student 2 Name", key: "s2Name", width: 24 },
      { header: "Student 2 Register Number", key: "s2Reg", width: 22 },
      { header: "Student 3 Name", key: "s3Name", width: 24 },
      { header: "Student 3 Register Number", key: "s3Reg", width: 22 },
      { header: "Team Size", key: "teamSize", width: 12 },
      { header: "Registration Date", key: "registrationDate", width: 22 },
      { header: "Registration Status", key: "registrationStatus", width: 18 },
      { header: "Group", key: "group", width: 10 },
      { header: "Reference Code", key: "referenceCode", width: 24 },
    ];

    styleHeaderRow(teamSheet.getRow(1));

    for (const team of teams) {
      const s1 = team.students[0];
      const s2 = team.students[1];
      const s3 = team.students[2]; // undefined for 2-member teams -> blank columns
      const res = team.activeReservation;

      const row = teamSheet.addRow({
        teamNumber: formatTeamNum(team.teamNumber),
        projectNumber: res ? formatProjectNum(res.project.projectNumber) : "",
        problemStatement: res ? res.project.title : "",
        s1Name: s1?.fullName ?? "",
        s1Reg: s1?.registrationNumber ? String(s1.registrationNumber) : "",
        s2Name: s2?.fullName ?? "",
        s2Reg: s2?.registrationNumber ? String(s2.registrationNumber) : "",
        s3Name: s3 ? s3.fullName : "",
        s3Reg: s3?.registrationNumber ? String(s3.registrationNumber) : "",
        teamSize: team.expectedMemberCount,
        registrationDate: res ? formatTimestamp(res.registration.submittedAt) : "",
        registrationStatus: res ? "Registered" : "Pending",
        group: team.group,
        referenceCode: res ? res.registration.referenceCode : "",
      });

      // Keep registration numbers strictly as text to preserve digits/leading zeros
      for (const colKey of ["s1Reg", "s2Reg", "s3Reg", "projectNumber"]) {
        const cell = row.getCell(colKey);
        cell.numFmt = "@";
      }
    }
  }

  // Sheet: Members (Student-Wise List)
  const memberSheet = workbook.addWorksheet(
    scope === "students" ? "Student-Wise Registrations" : "Members",
    {
      views: [{ state: "frozen", ySplit: 1 }],
    }
  );

  memberSheet.columns = [
    { header: "Team Number", key: "teamNumber", width: 14 },
    { header: "Group", key: "group", width: 10 },
    { header: "Project Number", key: "projectNumber", width: 15 },
    { header: "Category", key: "category", width: 34 },
    { header: "Problem Statement", key: "problemStatement", width: 42 },
    { header: "Member Slot", key: "slotOrder", width: 13 },
    { header: "Student Name", key: "studentName", width: 26 },
    { header: "Register Number", key: "registerNumber", width: 20 },
    { header: "Verification Status", key: "verificationStatus", width: 18 },
    { header: "Registration Status", key: "registrationStatus", width: 18 },
    { header: "Registration Date", key: "registrationDate", width: 22 },
  ];

  styleHeaderRow(memberSheet.getRow(1));

  for (const team of teams) {
    const res = team.activeReservation;
    for (const student of team.students) {
      const row = memberSheet.addRow({
        teamNumber: formatTeamNum(team.teamNumber),
        group: team.group,
        projectNumber: res ? formatProjectNum(res.project.projectNumber) : "",
        category: res ? `Category ${res.project.categoryCode} – ${res.project.categoryName}` : "",
        problemStatement: res ? res.project.title : "",
        slotOrder: student.slotOrder,
        studentName: student.fullName,
        registerNumber: student.registrationNumber ? String(student.registrationNumber) : "",
        verificationStatus: student.isVerified && student.registrationNumber ? "Verified" : "Pending Verification",
        registrationStatus: res ? "Registered" : "Pending",
        registrationDate: res ? formatTimestamp(res.registration.submittedAt) : "",
      });

      row.getCell("registerNumber").numFmt = "@";
      row.getCell("projectNumber").numFmt = "@";
    }
  }

  if (scope === "complete") {
    // Sheet 3: Availability (All 19 projects)
    const availabilitySheet = workbook.addWorksheet("Availability", {
      views: [{ state: "frozen", ySplit: 1 }],
    });

    availabilitySheet.columns = [
      { header: "Project Number", key: "projectNumber", width: 15 },
      { header: "Category", key: "category", width: 38 },
      { header: "Problem Statement Title", key: "title", width: 45 },
      { header: "Status", key: "status", width: 18 },
      { header: "Assigned Team", key: "assignedTeam", width: 16 },
    ];

    styleHeaderRow(availabilitySheet.getRow(1));

    for (const project of projects) {
      const row = availabilitySheet.addRow({
        projectNumber: formatProjectNum(project.projectNumber),
        category: `Category ${project.categoryCode} – ${project.categoryName}`,
        title: project.title,
        status: project.activeReservation ? "Already Selected" : "Available",
        assignedTeam: project.activeReservation
          ? formatTeamNum(project.activeReservation.team.teamNumber)
          : "",
      });
      row.getCell("projectNumber").numFmt = "@";
    }
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
