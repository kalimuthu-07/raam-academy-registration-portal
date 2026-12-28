"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  History,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";

interface AdminStudent {
  id: number;
  slotOrder: number;
  fullName: string;
  registrationNumber: string | null;
  isVerified: boolean;
}

interface AdminTeamRegistration {
  id: string;
  referenceCode: string;
  status: string;
  submittedAt: string;
  updatedAt: string;
  projectNumber: number;
  categoryCode: string;
  categoryName: string;
  projectTitle: string;
  problemStatement: string;
}

interface AdminTeam {
  id: number;
  teamNumber: number;
  group: "Boys" | "Girls";
  expectedMemberCount: number;
  status: "Registered" | "Pending";
  students: AdminStudent[];
  registration: AdminTeamRegistration | null;
}

interface AdminProject {
  id: number;
  projectNumber: number;
  categoryCode: string;
  categoryName: string;
  title: string;
  problemStatement: string;
  status: "Available" | "Already Selected";
  assignedTeamNumber: number | null;
}

interface AuditLogItem {
  id: number;
  action: string;
  entity: string;
  entityId: string;
  reason: string | null;
  details: string | null;
  createdAt: string;
  adminName: string;
  adminEmail: string;
}

interface CancelledRegistrationItem {
  id: string;
  referenceCode: string;
  teamNumber: number;
  group: string;
  projectNumber: number;
  projectTitle: string;
  submittedAt: string;
  cancelledAt: string | null;
  cancelledReason: string | null;
}

interface AdminOverviewResponse {
  admin: { name: string; email: string };
  portalReadiness: {
    isOpen: boolean;
    unverifiedCount: number;
    unverifiedStudents: {
      id: number;
      fullName: string;
      teamNumber: number;
      group: string;
      slotOrder: number;
    }[];
  };
  summary: {
    totalStudents: number;
    totalTeams: number;
    totalProjects: number;
    registeredTeams: number;
    pendingTeams: number;
    availableProjects: number;
    selectedProjects: number;
  };
  teams: AdminTeam[];
  projects: AdminProject[];
  cancelledRegistrations: CancelledRegistrationItem[];
  auditLogs: AuditLogItem[];
}

function fmtTeam(n: number) {
  return `Team ${String(n).padStart(2, "0")}`;
}

function fmtProject(n: number) {
  return String(n).padStart(2, "0");
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function AdminDashboard() {
  const router = useRouter();
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Active tab
  const [activeTab, setActiveTab] = useState<"registrations" | "verification" | "projects" | "audit">(
    "registrations"
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "Registered" | "Pending">("ALL");
  const [groupFilter, setGroupFilter] = useState<"ALL" | "Boys" | "Girls">("ALL");
  const [projectFilter, setProjectFilter] = useState<string>("ALL");

  // Lateral-entry / student reg-no inputs
  const [regDrafts, setRegDrafts] = useState<Record<number, string>>({});
  const [savingStudentId, setSavingStudentId] = useState<number | null>(null);

  // Modals
  const [detailTeam, setDetailTeam] = useState<AdminTeam | null>(null);
  const [cancelTeam, setCancelTeam] = useState<AdminTeam | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [correctTeam, setCorrectTeam] = useState<AdminTeam | null>(null);
  const [newProjectNum, setNewProjectNum] = useState<string>("");
  const [correctReason, setCorrectReason] = useState("");
  const [modalSubmitting, setModalSubmitting] = useState(false);

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      if (!res.ok) {
        throw new Error("Unable to fetch administrator overview.");
      }
      const json = (await res.json()) as AdminOverviewResponse;
      setData(json);

      // Initialize draft register numbers for all students
      setRegDrafts((prev) => {
        const next = { ...prev };
        for (const t of json.teams) {
          for (const s of t.students) {
            if (next[s.id] === undefined) {
              next[s.id] = s.registrationNumber ?? "";
            }
          }
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  const handleVerifyStudent = async (studentId: number, fullName: string) => {
    const val = (regDrafts[studentId] ?? "").trim();
    if (!val) {
      setFeedback({ type: "error", text: `Please enter a register number for ${fullName}.` });
      return;
    }

    setSavingStudentId(studentId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationNumber: val,
          reason: `Admin verified register number for ${fullName}`,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: body.error || "Unable to verify student." });
        return;
      }
      setFeedback({
        type: "success",
        text: `Verified ${fullName} (${body.student.registrationNumber}).`,
      });
      await loadOverview(true);
    } catch {
      setFeedback({ type: "error", text: "Network error while saving register number." });
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTeam?.registration || modalSubmitting) return;
    setModalSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/registrations/${cancelTeam.registration.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      const body = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: body.error || "Unable to cancel registration." });
        return;
      }
      setFeedback({
        type: "success",
        text: `Cancelled registration for ${fmtTeam(cancelTeam.teamNumber)}. Project ${fmtProject(
          cancelTeam.registration.projectNumber
        )} is now Available again.`,
      });
      setCancelTeam(null);
      setCancelReason("");
      await loadOverview(true);
    } catch {
      setFeedback({ type: "error", text: "Network error while cancelling registration." });
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleConfirmCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctTeam?.registration || !newProjectNum || modalSubmitting) return;
    setModalSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/registrations/${correctTeam.registration.id}/correct`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newProjectNumber: Number(newProjectNum),
          reason: correctReason.trim(),
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: body.error || "Unable to correct registration." });
        return;
      }
      setFeedback({
        type: "success",
        text: `Reassigned ${fmtTeam(correctTeam.teamNumber)} to Project ${fmtProject(
          Number(newProjectNum)
        )}.`,
      });
      setCorrectTeam(null);
      setNewProjectNum("");
      setCorrectReason("");
      await loadOverview(true);
    } catch {
      setFeedback({ type: "error", text: "Network error while updating registration." });
    } finally {
      setModalSubmitting(false);
    }
  };

  const filteredTeams = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();

    return data.teams.filter((t) => {
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (groupFilter !== "ALL" && t.group !== groupFilter) return false;
      if (projectFilter !== "ALL") {
        if (!t.registration || String(t.registration.projectNumber) !== projectFilter) return false;
      }
      if (q) {
        const teamStr = `${fmtTeam(t.teamNumber)} team ${t.teamNumber} ${t.group}`.toLowerCase();
        const studentStr = t.students
          .map((s) => `${s.fullName} ${s.registrationNumber ?? ""}`)
          .join(" ")
          .toLowerCase();
        const projectStr = t.registration
          ? `${t.registration.projectNumber} ${t.registration.projectTitle} ${t.registration.referenceCode}`.toLowerCase()
          : "";
        if (!teamStr.includes(q) && !studentStr.includes(q) && !projectStr.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [data, searchQuery, statusFilter, groupFilter, projectFilter]);

  const availableProjectsForSwap = useMemo(() => {
    if (!data) return [];
    return data.projects.filter((p) => p.status === "Available");
  }, [data]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#e6dec8] bg-white p-12 text-center shadow-xs">
          <RefreshCw className="mx-auto h-8 w-8 animate-spin text-[#c9a227]" />
          <p className="mt-4 font-heading text-lg font-semibold text-[#1a2b4a]">
            Loading Administrator Dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-red-200 bg-white p-8 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-red-600" />
          <p className="mt-3 font-heading text-lg font-bold text-[#1a2b4a]">Dashboard Error</p>
          <p className="mt-1 text-sm text-[#556070]">{error}</p>
          <button
            type="button"
            onClick={() => loadOverview()}
            className="mt-5 rounded-full bg-[#1a2b4a] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const allStudentsFlat = data.teams.flatMap((t) =>
    t.students.map((s) => ({
      ...s,
      teamNumber: t.teamNumber,
      group: t.group,
    }))
  );
  const unverifiedStudentsList = allStudentsFlat.filter(
    (s) => !s.isVerified || !s.registrationNumber
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Admin Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#e6dec8] pb-6 lg:flex-row lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#1a2b4a] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f5ecd1]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#c9a227]" />
            Protected Admin Portal
          </div>
          <h1 className="mt-2 font-heading text-3xl font-bold text-[#1a2b4a]">
            Final Project Allocation Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#556070]">
            Signed in as <strong className="text-[#1a2b4a]">{data.admin.name}</strong> (
            {data.admin.email})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/admin/export?scope=complete"
            className="inline-flex items-center gap-2 rounded-full bg-[#1a2b4a] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#132038]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#c9a227]" />
            Download All Registrations &ndash; Excel
          </a>

          <a
            href="/api/admin/export?scope=students"
            className="inline-flex items-center gap-2 rounded-full border border-[#1a2b4a]/20 bg-white px-4 py-2.5 text-xs font-semibold text-[#1a2b4a] shadow-2xs transition-colors hover:bg-[#f5ecd1]/60"
          >
            <Download className="h-3.5 w-3.5 text-[#a68318]" />
            Student-Wise List (.xlsx)
          </a>

          <button
            type="button"
            onClick={() => loadOverview(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e6dec8] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1a2b4a] hover:bg-[#fbf8ed]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#c9a227]" />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>

      {/* Portal Readiness Banner */}
      {!data.portalReadiness.isOpen ? (
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="text-sm">
              <p className="font-heading font-bold text-[#1a2b4a]">
                Action Required: {data.portalReadiness.unverifiedCount} Lateral-Entry Register
                Number(s) Pending Verification
              </p>
              <p className="mt-0.5 text-amber-900">
                Student registration remains closed until K. V. VISHAL (Team 06), S. SAHANA (Team
                16), and S. SWATHI SREE (Team 17) have verified register numbers.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("verification")}
            className="shrink-0 rounded-full bg-[#1a2b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132038]"
          >
            Verify Now ({data.portalReadiness.unverifiedCount})
          </button>
        </div>
      ) : (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-3.5 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
          <span>
            <strong>Portal Open:</strong> All 53 student register numbers are verified. Teams can
            submit project registrations.
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`mt-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 7 Summary Cards */}
      <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:grid-cols-7">
        {[
          { label: "Total Students", value: data.summary.totalStudents, tone: "text-[#1a2b4a]" },
          { label: "Total Teams", value: data.summary.totalTeams, tone: "text-[#1a2b4a]" },
          {
            label: "Problem Statements",
            value: data.summary.totalProjects,
            tone: "text-[#1a2b4a]",
          },
          {
            label: "Registered Teams",
            value: data.summary.registeredTeams,
            tone: "text-emerald-700",
          },
          { label: "Pending Teams", value: data.summary.pendingTeams, tone: "text-amber-700" },
          {
            label: "Available Projects",
            value: data.summary.availableProjects,
            tone: "text-[#a68318]",
          },
          {
            label: "Selected Projects",
            value: data.summary.selectedProjects,
            tone: "text-[#1a2b4a]",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[#e6dec8] bg-white p-4 shadow-2xs"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#556070]">
              {card.label}
            </p>
            <p className={`mt-1.5 font-heading text-3xl font-bold ${card.tone}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div className="mt-7 flex flex-wrap gap-2 border-b border-[#e6dec8] pb-3">
        {[
          { id: "registrations" as const, label: "Team Registrations (19)", icon: ClipboardList },
          {
            id: "verification" as const,
            label: `Roster Verification (${unverifiedStudentsList.length} pending)`,
            icon: UserCheck,
          },
          { id: "projects" as const, label: "Project Availability (19)", icon: FileSpreadsheet },
          { id: "audit" as const, label: `Audit Log (${data.auditLogs.length})`, icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[#1a2b4a] text-white shadow-xs"
                  : "border border-[#e6dec8] bg-white text-[#1a2b4a] hover:bg-[#fbf8ed]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? "text-[#c9a227]" : "text-[#556070]"}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TEAM REGISTRATIONS TABLE */}
      {activeTab === "registrations" && (
        <section className="mt-6 rounded-3xl border border-[#e6dec8] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#556070]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team number, student name, or register number..."
                className="w-full rounded-full border border-[#e6dec8] bg-[#fbf8ed] py-2 pl-9 pr-4 text-sm text-[#1a2b4a] focus:border-[#1a2b4a] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "ALL" | "Registered" | "Pending")
                }
                aria-label="Filter by registration status"
                className="rounded-full border border-[#e6dec8] bg-[#fbf8ed] px-3.5 py-2 text-xs font-semibold text-[#1a2b4a]"
              >
                <option value="ALL">All Statuses</option>
                <option value="Registered">Registered</option>
                <option value="Pending">Pending</option>
              </select>

              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value as "ALL" | "Boys" | "Girls")}
                aria-label="Filter by group"
                className="rounded-full border border-[#e6dec8] bg-[#fbf8ed] px-3.5 py-2 text-xs font-semibold text-[#1a2b4a]"
              >
                <option value="ALL">All Groups</option>
                <option value="Boys">Boys Teams</option>
                <option value="Girls">Girls Teams</option>
              </select>

              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                aria-label="Filter by problem statement"
                className="max-w-[230px] rounded-full border border-[#e6dec8] bg-[#fbf8ed] px-3.5 py-2 text-xs font-semibold text-[#1a2b4a]"
              >
                <option value="ALL">All Problem Statements</option>
                {data.projects.map((p) => (
                  <option key={p.projectNumber} value={String(p.projectNumber)}>
                    {fmtProject(p.projectNumber)}. {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#e6dec8]">
            <table className="min-w-[1180px] w-full divide-y divide-[#e6dec8] text-left text-xs">
              <thead className="bg-[#1a2b4a] text-white">
                <tr>
                  <th className="px-3.5 py-3 font-semibold">Team</th>
                  <th className="px-3.5 py-3 font-semibold">Status</th>
                  <th className="px-3.5 py-3 font-semibold">Proj. No.</th>
                  <th className="px-3.5 py-3 font-semibold">Problem Statement Title</th>
                  <th className="px-3.5 py-3 font-semibold">Student 1</th>
                  <th className="px-3.5 py-3 font-semibold">Reg. No. 1</th>
                  <th className="px-3.5 py-3 font-semibold">Student 2</th>
                  <th className="px-3.5 py-3 font-semibold">Reg. No. 2</th>
                  <th className="px-3.5 py-3 font-semibold">Student 3</th>
                  <th className="px-3.5 py-3 font-semibold">Reg. No. 3</th>
                  <th className="px-3.5 py-3 font-semibold">Size</th>
                  <th className="px-3.5 py-3 font-semibold">Registered At</th>
                  <th className="px-3.5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6dec8] bg-white">
                {filteredTeams.map((team) => {
                  const s1 = team.students[0];
                  const s2 = team.students[1];
                  const s3 = team.students[2]; // undefined for 2-member teams -> rendered blank
                  return (
                    <tr key={team.teamNumber} className="hover:bg-[#fbf8ed]/70">
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span className="font-bold text-[#1a2b4a]">{fmtTeam(team.teamNumber)}</span>
                        <span className="ml-1.5 rounded bg-[#f5ecd1] px-1.5 py-0.5 text-[10px] font-semibold text-[#7d5f0e]">
                          {team.group}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            team.status === "Registered"
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                          }`}
                        >
                          {team.status}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 font-mono font-semibold text-[#1a2b4a]">
                        {team.registration ? fmtProject(team.registration.projectNumber) : "—"}
                      </td>
                      <td className="max-w-[220px] px-3.5 py-3 font-medium text-[#1a2b4a]">
                        {team.registration ? team.registration.projectTitle : "Not selected yet"}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-[#1a2b4a]">
                        {s1?.fullName ?? ""}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap font-mono text-[#556070]">
                        {s1?.registrationNumber ?? (
                          <span className="text-amber-700 font-sans font-semibold">Pending</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-[#1a2b4a]">
                        {s2?.fullName ?? ""}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap font-mono text-[#556070]">
                        {s2?.registrationNumber ?? (
                          <span className="text-amber-700 font-sans font-semibold">Pending</span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-[#1a2b4a]">
                        {s3 ? s3.fullName : ""}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap font-mono text-[#556070]">
                        {s3
                          ? s3.registrationNumber ?? (
                              <span className="text-amber-700 font-sans font-semibold">Pending</span>
                            )
                          : ""}
                      </td>
                      <td className="px-3.5 py-3 text-center font-semibold text-[#1a2b4a]">
                        {team.expectedMemberCount}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-[#556070]">
                        {team.registration ? fmtDate(team.registration.submittedAt) : "—"}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailTeam(team)}
                            title="View team details"
                            className="rounded-lg border border-[#e6dec8] bg-white p-1.5 text-[#1a2b4a] hover:bg-[#fbf8ed]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {team.registration && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setCorrectTeam(team);
                                  setNewProjectNum("");
                                  setCorrectReason("");
                                }}
                                title="Correct assigned project"
                                className="rounded-lg border border-[#e6dec8] bg-white p-1.5 text-[#a68318] hover:bg-[#f5ecd1]/50"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelTeam(team);
                                  setCancelReason("");
                                }}
                                title="Cancel registration and reopen project"
                                className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: LATERAL-ENTRY & FULL ROSTER VERIFICATION */}
      {activeTab === "verification" && (
        <section className="mt-6 space-y-6">
          <div className="rounded-3xl border border-[#e6dec8] bg-white p-5 shadow-xs sm:p-6">
            <h2 className="font-heading text-xl font-bold text-[#1a2b4a]">
              Pending Lateral-Entry Register Number Verification
            </h2>
            <p className="mt-1 text-sm text-[#556070]">
              Enter and verify official register numbers for lateral-entry students before opening
              student registration. Every update is logged in the administrator audit trail.
            </p>

            {unverifiedStudentsList.length === 0 ? (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                <span>All 53 students have verified official register numbers.</span>
              </div>
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {unverifiedStudentsList.map((student) => (
                  <div
                    key={student.id}
                    className="rounded-2xl border border-amber-300 bg-amber-50/60 p-4"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                      {fmtTeam(student.teamNumber)} &middot; {student.group}
                    </p>
                    <p className="mt-1 font-heading text-lg font-bold text-[#1a2b4a]">
                      {student.fullName}
                    </p>
                    <div className="mt-3">
                      <label
                        htmlFor={`verify-${student.id}`}
                        className="block text-[11px] font-semibold uppercase tracking-wider text-[#556070]"
                      >
                        Official Register Number
                      </label>
                      <input
                        id={`verify-${student.id}`}
                        type="text"
                        value={regDrafts[student.id] ?? ""}
                        onChange={(e) =>
                          setRegDrafts((prev) => ({ ...prev, [student.id]: e.target.value }))
                        }
                        placeholder="Enter official register no."
                        className="mt-1 w-full rounded-xl border border-[#e6dec8] bg-white px-3 py-2 font-mono text-sm text-[#1a2b4a] focus:border-[#1a2b4a] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={savingStudentId === student.id}
                      onClick={() => handleVerifyStudent(student.id, student.fullName)}
                      className="mt-3 w-full rounded-full bg-[#1a2b4a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132038] disabled:opacity-60"
                    >
                      {savingStudentId === student.id ? "Saving..." : "Save & Verify"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-[#e6dec8] bg-white p-5 shadow-xs sm:p-6">
            <h3 className="font-heading text-lg font-bold text-[#1a2b4a]">
              Complete Approved Roster (53 Students)
            </h3>
            <p className="mt-1 text-xs text-[#556070]">
              Administrators can correct any register number here if an official correction is
              needed.
            </p>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-[#e6dec8]">
              <table className="w-full min-w-[680px] divide-y divide-[#e6dec8] text-left text-xs">
                <thead className="bg-[#fbf8ed] text-[#1a2b4a]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Team</th>
                    <th className="px-4 py-3 font-semibold">Slot</th>
                    <th className="px-4 py-3 font-semibold">Approved Student Name</th>
                    <th className="px-4 py-3 font-semibold">Register Number</th>
                    <th className="px-4 py-3 font-semibold">Verification</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e6dec8] bg-white">
                  {allStudentsFlat.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 font-semibold text-[#1a2b4a]">
                        {fmtTeam(s.teamNumber)} ({s.group})
                      </td>
                      <td className="px-4 py-2.5 text-[#556070]">Member {s.slotOrder}</td>
                      <td className="px-4 py-2.5 font-medium text-[#1a2b4a]">{s.fullName}</td>
                      <td className="px-4 py-2.5">
                        <input
                          type="text"
                          value={regDrafts[s.id] ?? ""}
                          onChange={(e) =>
                            setRegDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                          }
                          aria-label={`Register number for ${s.fullName}`}
                          className="w-44 rounded-lg border border-[#e6dec8] px-2.5 py-1.5 font-mono text-xs text-[#1a2b4a]"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        {s.isVerified && s.registrationNumber ? (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Verified
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={savingStudentId === s.id}
                          onClick={() => handleVerifyStudent(s.id, s.fullName)}
                          className="rounded-full border border-[#1a2b4a]/20 px-3 py-1 text-xs font-semibold text-[#1a2b4a] hover:bg-[#fbf8ed] disabled:opacity-50"
                        >
                          {savingStudentId === s.id ? "Saving..." : "Update"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: PROJECT AVAILABILITY MATRIX */}
      {activeTab === "projects" && (
        <section className="mt-6 rounded-3xl border border-[#e6dec8] bg-white p-5 shadow-xs sm:p-6">
          <h2 className="font-heading text-xl font-bold text-[#1a2b4a]">
            Problem Statement Availability Matrix (19 Projects)
          </h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#e6dec8]">
            <table className="w-full min-w-[700px] divide-y divide-[#e6dec8] text-left text-xs">
              <thead className="bg-[#1a2b4a] text-white">
                <tr>
                  <th className="px-4 py-3 font-semibold">No.</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Problem Statement Title</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Assigned Team</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6dec8] bg-white">
                {data.projects.map((p) => (
                  <tr key={p.projectNumber} className="hover:bg-[#fbf8ed]/60">
                    <td className="px-4 py-3 font-mono font-bold text-[#1a2b4a]">
                      {fmtProject(p.projectNumber)}
                    </td>
                    <td className="px-4 py-3 text-[#556070]">
                      Cat {p.categoryCode}: {p.categoryName}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#1a2b4a]">{p.title}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          p.status === "Available"
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#1a2b4a]">
                      {p.assignedTeamNumber ? fmtTeam(p.assignedTeamNumber) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: AUDIT LOG */}
      {activeTab === "audit" && (
        <section className="mt-6 rounded-3xl border border-[#e6dec8] bg-white p-5 shadow-xs sm:p-6">
          <h2 className="font-heading text-xl font-bold text-[#1a2b4a]">
            Administrator Audit Trail
          </h2>
          <p className="mt-1 text-sm text-[#556070]">
            Immutable record of administrator verifications, registration corrections, cancellations,
            and sign-ins.
          </p>

          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#e6dec8]">
            <table className="w-full min-w-[700px] divide-y divide-[#e6dec8] text-left text-xs">
              <thead className="bg-[#1a2b4a] text-white">
                <tr>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">Admin</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Entity</th>
                  <th className="px-4 py-3 font-semibold">Reason / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6dec8] bg-white">
                {data.auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#556070]">
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#fbf8ed]/60">
                      <td className="px-4 py-3 whitespace-nowrap text-[#556070]">
                        {fmtDate(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-[#1a2b4a]">
                        {log.adminName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="rounded-full bg-[#fbf8ed] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1a2b4a] ring-1 ring-[#e6dec8]">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#556070]">
                        {log.entity} #{log.entityId}
                      </td>
                      <td className="px-4 py-3 text-[#1a2b4a]">{log.reason || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* VIEW DETAILS MODAL */}
      {detailTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a2b4a]/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#e6dec8] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#e6dec8] pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#c9a227]">
                  Team Details &middot; {detailTeam.group} Group
                </p>
                <h3 className="mt-1 font-heading text-2xl font-bold text-[#1a2b4a]">
                  {fmtTeam(detailTeam.teamNumber)} ({detailTeam.expectedMemberCount} Members)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailTeam(null)}
                aria-label="Close modal"
                className="rounded-xl border border-[#e6dec8] p-2 text-[#556070] hover:bg-[#fbf8ed]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#556070]">
                  Approved Roster
                </h4>
                <div className="mt-2 divide-y divide-[#e6dec8] rounded-2xl border border-[#e6dec8]">
                  {detailTeam.students.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between px-4 py-2.5 text-sm"
                    >
                      <span className="font-semibold text-[#1a2b4a]">
                        {s.slotOrder}. {s.fullName}
                      </span>
                      <span className="font-mono text-xs text-[#556070]">
                        {s.registrationNumber || "PENDING VERIFICATION"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {detailTeam.registration ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    Registered Project &middot; {detailTeam.registration.referenceCode}
                  </p>
                  <p className="mt-1 font-heading text-lg font-bold text-[#1a2b4a]">
                    {fmtProject(detailTeam.registration.projectNumber)}.{" "}
                    {detailTeam.registration.projectTitle}
                  </p>
                  <p className="mt-1 text-xs text-[#556070]">
                    Category {detailTeam.registration.categoryCode} &mdash;{" "}
                    {detailTeam.registration.categoryName}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[#556070]">
                    {detailTeam.registration.problemStatement}
                  </p>
                  <p className="mt-3 text-xs text-[#556070]">
                    Submitted: {fmtDate(detailTeam.registration.submittedAt)}
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  This team has not registered a problem statement yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CANCEL / REOPEN MODAL */}
      {cancelTeam && cancelTeam.registration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a2b4a]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-red-200 bg-white p-6 shadow-xl">
            <h3 className="font-heading text-xl font-bold text-red-700">
              Cancel Registration &amp; Reopen Project?
            </h3>
            <p className="mt-2 text-sm text-[#556070]">
              You are cancelling the registration for{" "}
              <strong className="text-[#1a2b4a]">{fmtTeam(cancelTeam.teamNumber)}</strong> (Project{" "}
              {fmtProject(cancelTeam.registration.projectNumber)}:{" "}
              {cancelTeam.registration.projectTitle}). This will immediately unlock the project so
              any unregistered team can select it, and record the action in the audit log.
            </p>

            <form onSubmit={handleConfirmCancel} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="cancel-reason"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#1a2b4a]"
                >
                  Reason for Cancellation (Required)
                </label>
                <textarea
                  id="cancel-reason"
                  required
                  minLength={3}
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Team requested project reallocation with faculty approval"
                  className="mt-1.5 w-full rounded-xl border border-[#e6dec8] bg-[#fbf8ed]/60 p-3 text-sm text-[#1a2b4a] focus:border-[#1a2b4a] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelTeam(null)}
                  className="rounded-full border border-[#e6dec8] px-4 py-2 text-xs font-semibold text-[#1a2b4a] hover:bg-[#fbf8ed]"
                >
                  Keep Registration
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {modalSubmitting ? "Cancelling..." : "Confirm Cancel & Reopen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CORRECT REGISTRATION MODAL */}
      {correctTeam && correctTeam.registration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a2b4a]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-[#e6dec8] bg-white p-6 shadow-xl">
            <h3 className="font-heading text-xl font-bold text-[#1a2b4a]">
              Correct Registration &mdash; {fmtTeam(correctTeam.teamNumber)}
            </h3>
            <p className="mt-1 text-sm text-[#556070]">
              Currently assigned: Project {fmtProject(correctTeam.registration.projectNumber)} (
              {correctTeam.registration.projectTitle}). Reassigning will release the current project
              and lock the newly selected project atomically.
            </p>

            <form onSubmit={handleConfirmCorrect} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="new-project"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#1a2b4a]"
                >
                  Select New Available Problem Statement
                </label>
                <select
                  id="new-project"
                  required
                  value={newProjectNum}
                  onChange={(e) => setNewProjectNum(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#e6dec8] bg-[#fbf8ed]/60 px-3.5 py-2.5 text-sm text-[#1a2b4a]"
                >
                  <option value="">-- Choose an available project --</option>
                  {availableProjectsForSwap.map((p) => (
                    <option key={p.projectNumber} value={String(p.projectNumber)}>
                      {fmtProject(p.projectNumber)}. {p.title} (Cat {p.categoryCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="correct-reason"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#1a2b4a]"
                >
                  Reason for Correction (Required)
                </label>
                <textarea
                  id="correct-reason"
                  required
                  minLength={3}
                  rows={3}
                  value={correctReason}
                  onChange={(e) => setCorrectReason(e.target.value)}
                  placeholder="e.g. Faculty coordinator approved project switch"
                  className="mt-1.5 w-full rounded-xl border border-[#e6dec8] bg-[#fbf8ed]/60 p-3 text-sm text-[#1a2b4a] focus:border-[#1a2b4a] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCorrectTeam(null)}
                  className="rounded-full border border-[#e6dec8] px-4 py-2 text-xs font-semibold text-[#1a2b4a] hover:bg-[#fbf8ed]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting || !newProjectNum}
                  className="rounded-full bg-[#1a2b4a] px-5 py-2 text-xs font-semibold text-white hover:bg-[#132038] disabled:opacity-60"
                >
                  {modalSubmitting ? "Updating..." : "Save Correction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
