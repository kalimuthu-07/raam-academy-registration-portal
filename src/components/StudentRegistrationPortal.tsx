"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Lock,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { CATEGORY_DEFINITIONS } from "@/data/seedData";

interface StudentMember {
  slotOrder: number;
  fullName: string;
  registrationNumber: string | null;
  isVerified: boolean;
}

interface TeamRecord {
  teamNumber: number;
  group: "Boys" | "Girls";
  expectedMemberCount: number;
  isRegistered: boolean;
  members: StudentMember[];
}

interface ProjectRecord {
  projectNumber: number;
  categoryCode: "A" | "B" | "C" | "D";
  categoryName: string;
  title: string;
  problemStatement: string;
  status: "Available" | "Already Selected";
}

interface PortalStateResponse {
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
  stats: {
    totalStudents: number;
    totalTeams: number;
    totalProjects: number;
    registeredTeams: number;
    pendingTeams: number;
    availableProjects: number;
    selectedProjects: number;
  };
  teams: TeamRecord[];
  projects: ProjectRecord[];
}

interface RegistrationReceipt {
  id: string;
  referenceCode: string;
  status: string;
  submittedAt: string;
  team: {
    teamNumber: number;
    group: string;
    expectedMemberCount: number;
    members: {
      slotOrder: number;
      fullName: string;
      registrationNumber: string | null;
    }[];
  };
  project: {
    projectNumber: number;
    categoryCode: string;
    categoryName: string;
    title: string;
    problemStatement: string;
  };
}

function formatTeamNum(n: number) {
  return `Team ${String(n).padStart(2, "0")}`;
}

function formatProjectNum(n: number) {
  return String(n).padStart(2, "0");
}

function formatDateTime(iso: string) {
  const date = new Date(iso);
  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function StudentRegistrationPortal() {
  const [data, setData] = useState<PortalStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [groupFilter, setGroupFilter] = useState<"ALL" | "Boys" | "Girls">("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "A" | "B" | "C" | "D">("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState<"ALL" | "Available" | "Already Selected">("ALL");
  const [projectSearch, setProjectSearch] = useState("");

  // Selection state
  const [selectedTeamNumber, setSelectedTeamNumber] = useState<number | null>(null);
  const [memberRegInputs, setMemberRegInputs] = useState<Record<number, string>>({});
  const [selectedProjectNumber, setSelectedProjectNumber] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<RegistrationReceipt | null>(null);

  // View-own-registration state for already-registered teams
  const [lookupRegNo, setLookupRegNo] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [viewedReceipt, setViewedReceipt] = useState<RegistrationReceipt | null>(null);

  const fetchPortalState = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/portal/state", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Failed to load registration portal data.");
      }
      const json = (await res.json()) as PortalStateResponse;
      setData(json);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Unable to load portal data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPortalState();
    // Respect ?category=A|B|C|D query parameter on mount
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get("category")?.toUpperCase();
      if (cat === "A" || cat === "B" || cat === "C" || cat === "D") {
        setCategoryFilter(cat);
      }
    }
  }, [fetchPortalState]);

  const selectedTeam = useMemo(() => {
    if (!data || selectedTeamNumber === null) return null;
    return data.teams.find((t) => t.teamNumber === selectedTeamNumber) ?? null;
  }, [data, selectedTeamNumber]);

  const selectedProject = useMemo(() => {
    if (!data || selectedProjectNumber === null) return null;
    return data.projects.find((p) => p.projectNumber === selectedProjectNumber) ?? null;
  }, [data, selectedProjectNumber]);

  // Synchronize pre-filled registration numbers when team selection changes
  const handleSelectTeam = (team: TeamRecord) => {
    setSelectedTeamNumber(team.teamNumber);
    setSubmitError(null);
    setConfirmed(false);
    setLookupError(null);
    setLookupRegNo("");
    setViewedReceipt(null);

    const initialRegs: Record<number, string> = {};
    for (const m of team.members) {
      initialRegs[m.slotOrder] = m.registrationNumber ?? "";
    }
    setMemberRegInputs(initialRegs);
  };

  const handleSelectProject = (project: ProjectRecord) => {
    if (project.status !== "Available") return;
    setSelectedProjectNumber(project.projectNumber);
    setSubmitError(null);
  };

  const filteredTeams = useMemo(() => {
    if (!data) return [];
    if (groupFilter === "ALL") return data.teams;
    return data.teams.filter((t) => t.group === groupFilter);
  }, [data, groupFilter]);

  const groupedProjects = useMemo(() => {
    if (!data) return [];
    const q = projectSearch.trim().toLowerCase();

    return CATEGORY_DEFINITIONS.filter(
      (cat) => categoryFilter === "ALL" || cat.code === categoryFilter
    )
      .map((cat) => {
        const items = data.projects.filter((p) => {
          if (p.categoryCode !== cat.code) return false;
          if (availabilityFilter !== "ALL" && p.status !== availabilityFilter) return false;
          if (q) {
            const haystack = `${p.projectNumber} ${p.title} ${p.problemStatement} ${p.categoryName}`.toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });
        return { ...cat, projects: items };
      })
      .filter((group) => group.projects.length > 0);
  }, [data, categoryFilter, availabilityFilter, projectSearch]);

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeam || !selectedProject || submitting) return;

    setSubmitError(null);

    if (!confirmed) {
      setSubmitError("Please tick the confirmation checkbox before submitting.");
      return;
    }

    const membersPayload = selectedTeam.members.map((m) => ({
      slotOrder: m.slotOrder,
      fullName: m.fullName,
      registrationNumber: (memberRegInputs[m.slotOrder] ?? "").trim(),
    }));

    if (membersPayload.some((m) => !m.registrationNumber)) {
      setSubmitError("Every team member must have a verified register number before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamNumber: selectedTeam.teamNumber,
          projectNumber: selectedProject.projectNumber,
          confirmed: true,
          members: membersPayload,
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        setSubmitError(body.error || "Registration could not be completed. Please try again.");
        // If project was just claimed or team already registered, refresh live availability immediately
        if (res.status === 409) {
          await fetchPortalState(true);
          if (body.code === "PROJECT_ALREADY_SELECTED") {
            setSelectedProjectNumber(null);
            setConfirmed(false);
          }
        }
        return;
      }

      setReceipt(body.registration as RegistrationReceipt);
      setConfirmed(false);
      await fetchPortalState(true);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch {
      setSubmitError("Network error while submitting registration. No project was locked. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookupOwnRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeam || lookupLoading) return;
    setLookupError(null);
    setLookupLoading(true);
    try {
      const res = await fetch("/api/registrations/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamNumber: selectedTeam.teamNumber,
          registrationNumber: lookupRegNo.trim(),
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setLookupError(body.error || "Unable to verify team membership.");
        return;
      }
      setViewedReceipt(body.registration as RegistrationReceipt);
    } catch {
      setLookupError("Network error while retrieving registration details.");
    } finally {
      setLookupLoading(false);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#e6dec8] bg-white p-12 text-center shadow-xs">
          <RefreshCw className="mx-auto h-8 w-8 animate-spin text-[#c9a227]" />
          <p className="mt-4 font-heading text-lg font-semibold text-[#1a2b4a]">
            Loading Final Project Registration Portal...
          </p>
          <p className="mt-1 text-sm text-[#556070]">
            Fetching live team allocations and problem statement availability.
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (loadError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xs">
          <AlertTriangle className="mx-auto h-9 w-9 text-red-600" />
          <h2 className="mt-3 font-heading text-xl font-bold text-[#1a2b4a]">
            Unable to Load Portal Data
          </h2>
          <p className="mt-2 text-sm text-[#556070]">{loadError}</p>
          <button
            type="button"
            onClick={() => fetchPortalState()}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#1a2b4a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132038]"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Success screen right after registration submission
  if (receipt) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-lg">
          <div className="bg-[#1a2b4a] px-6 py-8 text-center text-white sm:px-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 ring-2 ring-emerald-400">
              <CheckCircle2 className="h-8 w-8 text-emerald-300" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a227]">
              RAAM Academy &middot; Registration Confirmed
            </p>
            <h1 className="mt-2 font-heading text-3xl font-bold">Registration Successful!</h1>
            <p className="mt-2 text-sm text-slate-300">
              Both {formatTeamNum(receipt.team.teamNumber)} and Project{" "}
              {formatProjectNum(receipt.project.projectNumber)} are now permanently locked in the
              official database.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#c9a227]/40 bg-white/10 px-4 py-1.5 font-mono text-xs text-[#f5ecd1]">
              Reference: {receipt.referenceCode}
            </div>
          </div>

          <div className="space-y-6 p-6 sm:p-10">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#e6dec8] bg-[#fbf8ed] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#556070]">
                  Team Details
                </p>
                <p className="mt-1 font-heading text-xl font-bold text-[#1a2b4a]">
                  {formatTeamNum(receipt.team.teamNumber)}
                </p>
                <p className="text-sm text-[#556070]">
                  {receipt.team.group} Group &middot; {receipt.team.expectedMemberCount} Members
                </p>
              </div>
              <div className="rounded-2xl border border-[#e6dec8] bg-[#fbf8ed] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#556070]">
                  Registration Date &amp; Time
                </p>
                <p className="mt-1 font-heading text-lg font-bold text-[#1a2b4a]">
                  {formatDateTime(receipt.submittedAt)}
                </p>
                <p className="text-xs font-medium text-emerald-700">Status: {receipt.status}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e6dec8] bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#c9a227]">
                Category {receipt.project.categoryCode} &mdash; {receipt.project.categoryName}
              </p>
              <h2 className="mt-1 font-heading text-xl font-bold text-[#1a2b4a]">
                {formatProjectNum(receipt.project.projectNumber)}. {receipt.project.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#556070]">
                {receipt.project.problemStatement}
              </p>
            </div>

            <div>
              <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-[#1a2b4a]">
                Registered Team Members ({receipt.team.members.length})
              </h3>
              <div className="mt-3 divide-y divide-[#e6dec8] overflow-hidden rounded-2xl border border-[#e6dec8]">
                {receipt.team.members.map((m) => (
                  <div
                    key={m.slotOrder}
                    className="flex flex-col justify-between gap-1 bg-white px-4 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#fbf8ed] text-xs font-bold text-[#1a2b4a] ring-1 ring-[#e6dec8]">
                        {m.slotOrder}
                      </span>
                      <span className="font-medium text-[#1a2b4a]">{m.fullName}</span>
                    </div>
                    <span className="font-mono text-sm text-[#556070]">{m.registrationNumber}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e6dec8] pt-6">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-full border border-[#1a2b4a]/20 bg-white px-5 py-2.5 text-sm font-semibold text-[#1a2b4a] hover:bg-[#fbf8ed]"
              >
                <Printer className="h-4 w-4" />
                Print Confirmation
              </button>
              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  setSelectedTeamNumber(null);
                  setSelectedProjectNumber(null);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[#1a2b4a] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#132038]"
              >
                Back to Registration Portal
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const portalOpen = data.portalReadiness.isOpen;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#e6dec8] pb-8 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#c9a227]/35 bg-[#f5ecd1]/70 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#8d6d10]">
            <Sparkles className="h-3.5 w-3.5" />
            Six-Day n8n AI &amp; Workflow Automation Programme
          </div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-[#1a2b4a] sm:text-4xl">
            Final Project Registration
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#556070] sm:text-base">
            Select your pre-assigned team (Team 01 &ndash; Team 19), confirm your approved team
            members, and reserve one available capstone problem statement.
          </p>
        </div>

        {/* Live Counter Pills */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-2xl border border-[#e6dec8] bg-white px-4 py-2.5 shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#556070]">
              Available Projects
            </p>
            <p className="font-heading text-xl font-bold text-emerald-700">
              {data.stats.availableProjects}
              <span className="text-sm font-normal text-[#556070]">/{data.stats.totalProjects}</span>
            </p>
          </div>
          <div className="rounded-2xl border border-[#e6dec8] bg-white px-4 py-2.5 shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#556070]">
              Registered Teams
            </p>
            <p className="font-heading text-xl font-bold text-[#1a2b4a]">
              {data.stats.registeredTeams}
              <span className="text-sm font-normal text-[#556070]">/{data.stats.totalTeams}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchPortalState(true)}
            title="Refresh live availability"
            className="inline-flex h-[58px] items-center gap-2 rounded-2xl border border-[#e6dec8] bg-white px-4 text-xs font-semibold text-[#1a2b4a] shadow-2xs transition-colors hover:bg-[#f5ecd1]/50"
          >
            <RefreshCw className="h-4 w-4 text-[#c9a227]" />
            Refresh
          </button>
        </div>
      </div>

      {/* Portal verification notice if lateral-entry reg numbers are still pending */}
      {!portalOpen && (
        <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50/90 p-5 shadow-2xs">
          <div className="flex items-start gap-3.5">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
            <div className="space-y-1.5 text-sm">
              <h2 className="font-heading text-base font-bold text-[#1a2b4a]">
                Registration Submissions Pending Administrator Verification
              </h2>
              <p className="text-amber-950/90">
                Student registration opens as soon as the RAAM Academy administrator enters and
                verifies the {data.portalReadiness.unverifiedCount} pending lateral-entry register
                number(s):{" "}
                <span className="font-semibold">
                  {data.portalReadiness.unverifiedStudents
                    .map((s) => `${s.fullName} (${formatTeamNum(s.teamNumber)})`)
                    .join(", ")}
                </span>
                . You can preview your team roster and explore all 19 problem statements below.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* STEP 1: TEAM SELECTION */}
      <section className="mt-8 rounded-3xl border border-[#e6dec8] bg-white p-5 shadow-xs sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#c9a227]">
              Step 1 of 4
            </span>
            <h2 className="mt-1 font-heading text-xl font-bold text-[#1a2b4a] sm:text-2xl">
              Select Your Pre-Assigned Team (Team 01 &ndash; Team 19)
            </h2>
            <p className="mt-1 text-sm text-[#556070]">
              53 students &middot; 19 teams (15 teams of 3 members, 4 teams of 2 members). Boys and
              girls teams follow the official RAAM Academy allocation.
            </p>
          </div>

          <div className="inline-flex rounded-full border border-[#e6dec8] bg-[#fbf8ed] p-1">
            {(["ALL", "Boys", "Girls"] as const).map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setGroupFilter(grp)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  groupFilter === grp
                    ? "bg-[#1a2b4a] text-white shadow-2xs"
                    : "text-[#556070] hover:text-[#1a2b4a]"
                }`}
              >
                {grp === "ALL" ? "All (19)" : grp === "Boys" ? "Boys (12)" : "Girls (7)"}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filteredTeams.map((team) => {
            const isSelected = selectedTeamNumber === team.teamNumber;
            return (
              <button
                key={team.teamNumber}
                type="button"
                onClick={() => handleSelectTeam(team)}
                className={`group flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all ${
                  isSelected
                    ? "border-[#1a2b4a] bg-[#1a2b4a] text-white shadow-md ring-2 ring-[#c9a227]"
                    : team.isRegistered
                      ? "border-emerald-200 bg-emerald-50/60 text-[#1a2b4a] hover:border-emerald-400"
                      : "border-[#e6dec8] bg-[#fbf8ed]/60 text-[#1a2b4a] hover:border-[#c9a227] hover:bg-white hover:shadow-xs"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-base font-bold">
                    {formatTeamNum(team.teamNumber)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isSelected
                        ? "bg-white/15 text-[#f5ecd1]"
                        : team.group === "Boys"
                          ? "bg-[#1a2b4a]/10 text-[#1a2b4a]"
                          : "bg-[#c9a227]/20 text-[#7d5f0e]"
                    }`}
                  >
                    {team.group}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-1 text-xs">
                  <span className={isSelected ? "text-slate-200" : "text-[#556070]"}>
                    {team.expectedMemberCount} Members
                  </span>
                  {team.isRegistered ? (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isSelected ? "text-emerald-300" : "text-emerald-700"
                      }`}
                    >
                      <Lock className="h-3 w-3" />
                      Registered
                    </span>
                  ) : (
                    <span
                      className={`font-semibold ${isSelected ? "text-[#f5ecd1]" : "text-[#a68318]"}`}
                    >
                      Available
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* STEP 2: TEAM MEMBER ROSTER (Dynamic 2 or 3 members) OR VIEW OWN REGISTRATION */}
        {selectedTeam && (
          <div className="mt-7 rounded-2xl border border-[#e6dec8] bg-[#fbf8ed] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6dec8] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1a2b4a] text-white">
                  <Users className="h-5 w-5 text-[#c9a227]" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#c9a227]">
                    Step 2 of 4 &middot; Approved Team Roster
                  </span>
                  <h3 className="font-heading text-lg font-bold text-[#1a2b4a]">
                    {formatTeamNum(selectedTeam.teamNumber)} &mdash; {selectedTeam.group} (
                    {selectedTeam.expectedMemberCount} Members)
                  </h3>
                </div>
              </div>

              {selectedTeam.isRegistered ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Already Registered &amp; Locked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-[#1a2b4a] ring-1 ring-[#e6dec8]">
                  <UserCheck className="h-3.5 w-3.5 text-[#c9a227]" />
                  Official Roster Locked ({selectedTeam.expectedMemberCount} slots)
                </span>
              )}
            </div>

            {selectedTeam.isRegistered ? (
              <div className="mt-5 space-y-5">
                <p className="text-sm text-[#556070]">
                  {formatTeamNum(selectedTeam.teamNumber)} has already completed project
                  registration and cannot submit another registration. To view your team&apos;s
                  locked project receipt, enter any one member&apos;s official register number below.
                </p>

                {!viewedReceipt ? (
                  <form
                    onSubmit={handleLookupOwnRegistration}
                    className="flex flex-col gap-3 sm:flex-row sm:items-end"
                  >
                    <div className="flex-1">
                      <label
                        htmlFor="lookupRegNo"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#1a2b4a]"
                      >
                        Member Register Number
                      </label>
                      <input
                        id="lookupRegNo"
                        type="text"
                        required
                        value={lookupRegNo}
                        onChange={(e) => setLookupRegNo(e.target.value)}
                        placeholder="e.g. 910625103103"
                        className="mt-1.5 w-full rounded-xl border border-[#e6dec8] bg-white px-4 py-2.5 font-mono text-sm text-[#1a2b4a] focus:border-[#1a2b4a] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={lookupLoading}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1a2b4a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#132038] disabled:opacity-60"
                    >
                      <Eye className="h-4 w-4 text-[#c9a227]" />
                      {lookupLoading ? "Verifying..." : "View Team Registration"}
                    </button>
                  </form>
                ) : (
                  <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e6dec8] pb-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#c9a227]">
                          Verified Team Receipt &middot; {viewedReceipt.referenceCode}
                        </p>
                        <h4 className="mt-0.5 font-heading text-lg font-bold text-[#1a2b4a]">
                          Project {formatProjectNum(viewedReceipt.project.projectNumber)}:{" "}
                          {viewedReceipt.project.title}
                        </h4>
                      </div>
                      <span className="text-xs font-medium text-[#556070]">
                        Registered: {formatDateTime(viewedReceipt.submittedAt)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#556070]">
                      {viewedReceipt.project.problemStatement}
                    </p>
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      {viewedReceipt.team.members.map((m) => (
                        <div
                          key={m.slotOrder}
                          className="rounded-xl border border-[#e6dec8] bg-[#fbf8ed] px-3 py-2 text-xs"
                        >
                          <p className="font-semibold text-[#1a2b4a]">
                            {m.slotOrder}. {m.fullName}
                          </p>
                          <p className="mt-0.5 font-mono text-[#556070]">{m.registrationNumber}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {lookupError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                    {lookupError}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-5">
                <p className="text-xs text-[#556070]">
                  Member names are locked to the official RAAM Academy roster. All{" "}
                  {selectedTeam.expectedMemberCount} register numbers are validated against the
                  official register list on submission.
                </p>

                <div
                  className={`mt-4 grid gap-4 ${
                    selectedTeam.expectedMemberCount === 2 ? "md:grid-cols-2" : "md:grid-cols-3"
                  }`}
                >
                  {selectedTeam.members.map((member) => {
                    const pendingAdmin = !member.isVerified || !member.registrationNumber;
                    return (
                      <div
                        key={member.slotOrder}
                        data-testid={`member-slot-${member.slotOrder}`}
                        className="rounded-2xl border border-[#e6dec8] bg-white p-4 shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#c9a227]">
                            Member {member.slotOrder}
                          </span>
                          {pendingAdmin ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              Pending Admin Verification
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Official Roster
                            </span>
                          )}
                        </div>

                        <div className="mt-3">
                          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#556070]">
                            Student Name (Read-only)
                          </label>
                          <input
                            type="text"
                            readOnly
                            value={member.fullName}
                            aria-label={`Member ${member.slotOrder} Student Name`}
                            className="mt-1 w-full cursor-not-allowed rounded-xl border border-[#e6dec8] bg-[#fbf8ed] px-3 py-2 text-sm font-semibold text-[#1a2b4a]"
                          />
                        </div>

                        <div className="mt-3">
                          <label
                            htmlFor={`reg-slot-${member.slotOrder}`}
                            className="block text-[11px] font-semibold uppercase tracking-wider text-[#556070]"
                          >
                            Register Number
                          </label>
                          <input
                            id={`reg-slot-${member.slotOrder}`}
                            type="text"
                            value={memberRegInputs[member.slotOrder] ?? ""}
                            onChange={(e) =>
                              setMemberRegInputs((prev) => ({
                                ...prev,
                                [member.slotOrder]: e.target.value,
                              }))
                            }
                            placeholder={
                              pendingAdmin ? "Awaiting admin verification" : "Enter register number"
                            }
                            disabled={pendingAdmin}
                            className={`mt-1 w-full rounded-xl border px-3 py-2 font-mono text-sm ${
                              pendingAdmin
                                ? "cursor-not-allowed border-amber-300 bg-amber-50 text-amber-900"
                                : "border-[#e6dec8] bg-white text-[#1a2b4a] focus:border-[#1a2b4a] focus:outline-none"
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* STEP 3: PROBLEM STATEMENT CATALOGUE (19 Projects in 4 Categories) */}
      <section className="mt-8 rounded-3xl border border-[#e6dec8] bg-white p-5 shadow-xs sm:p-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#c9a227]">
              Step 3 of 4
            </span>
            <h2 className="mt-1 font-heading text-xl font-bold text-[#1a2b4a] sm:text-2xl">
              Choose One Available Problem Statement (19 Projects)
            </h2>
            <p className="mt-1 text-sm text-[#556070]">
              Clicking a project previews it in your summary without locking it. Availability locks
              only after your final registration is confirmed and saved.
            </p>
          </div>

          {/* Search & Availability filter */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#556070]" />
              <input
                type="search"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Search problem statements..."
                className="w-full rounded-full border border-[#e6dec8] bg-[#fbf8ed] py-2 pl-9 pr-4 text-sm text-[#1a2b4a] placeholder:text-[#556070] focus:border-[#1a2b4a] focus:bg-white focus:outline-none sm:w-64"
              />
            </div>

            <select
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(e.target.value as "ALL" | "Available" | "Already Selected")
              }
              aria-label="Filter by availability"
              className="rounded-full border border-[#e6dec8] bg-[#fbf8ed] px-4 py-2 text-xs font-semibold text-[#1a2b4a] focus:border-[#1a2b4a] focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Available">Available Only</option>
              <option value="Already Selected">Already Selected</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              categoryFilter === "ALL"
                ? "bg-[#1a2b4a] text-white"
                : "border border-[#e6dec8] bg-[#fbf8ed] text-[#1a2b4a] hover:border-[#c9a227]"
            }`}
          >
            All Categories (19)
          </button>
          {CATEGORY_DEFINITIONS.map((cat) => (
            <button
              key={cat.code}
              type="button"
              onClick={() => setCategoryFilter(cat.code)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === cat.code
                  ? "bg-[#1a2b4a] text-white"
                  : "border border-[#e6dec8] bg-[#fbf8ed] text-[#1a2b4a] hover:border-[#c9a227]"
              }`}
            >
              Category {cat.code}: {cat.title}
            </button>
          ))}
        </div>

        {/* Grouped Problem Statement Cards */}
        <div className="mt-7 space-y-10">
          {groupedProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#e6dec8] bg-[#fbf8ed] p-10 text-center text-sm text-[#556070]">
              No problem statements match your current search or filter.
            </div>
          ) : (
            groupedProjects.map((group) => (
              <div key={group.code}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#e6dec8] pb-2.5">
                  <h3 className="font-heading text-lg font-bold text-[#1a2b4a]">{group.label}</h3>
                  <span className="text-xs font-semibold text-[#556070]">
                    {group.projects.filter((p) => p.status === "Available").length} of{" "}
                    {group.projects.length} available
                  </span>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {group.projects.map((project) => {
                    const isAvailable = project.status === "Available";
                    const isPicked = selectedProjectNumber === project.projectNumber;
                    return (
                      <div
                        key={project.projectNumber}
                        className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                          !isAvailable
                            ? "border-slate-200 bg-slate-100/80 opacity-75"
                            : isPicked
                              ? "border-[#1a2b4a] bg-[#fbf8ed] shadow-md ring-2 ring-[#c9a227]"
                              : "border-[#e6dec8] bg-white hover:border-[#c9a227] hover:shadow-sm"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <span
                              className={`inline-flex items-center rounded-lg px-2.5 py-1 font-heading text-xs font-bold ${
                                !isAvailable
                                  ? "bg-slate-200 text-slate-600"
                                  : isPicked
                                    ? "bg-[#1a2b4a] text-[#f5ecd1]"
                                    : "bg-[#fbf8ed] text-[#1a2b4a] ring-1 ring-[#e6dec8]"
                              }`}
                            >
                              Project {formatProjectNum(project.projectNumber)}
                            </span>

                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                                isAvailable
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {!isAvailable && <Lock className="h-3 w-3" />}
                              {project.status}
                            </span>
                          </div>

                          <h4 className="mt-3 font-heading text-lg font-bold leading-snug text-[#1a2b4a]">
                            {project.title}
                          </h4>
                          <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[#a68318]">
                            Category {project.categoryCode} &mdash; {project.categoryName}
                          </p>
                          <p className="mt-2.5 text-sm leading-relaxed text-[#556070]">
                            {project.problemStatement}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-[#e6dec8]/70 pt-3.5">
                          <span className="text-xs text-[#556070]">
                            {isAvailable
                              ? isPicked
                                ? "Selected for your summary below"
                                : "Open for one team"
                              : "Reserved by another team"}
                          </span>
                          <button
                            type="button"
                            disabled={!isAvailable || Boolean(selectedTeam?.isRegistered)}
                            onClick={() => handleSelectProject(project)}
                            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                              !isAvailable
                                ? "cursor-not-allowed bg-slate-200 text-slate-500"
                                : isPicked
                                  ? "bg-[#1a2b4a] text-white"
                                  : "bg-[#c9a227] text-white hover:bg-[#b58f1d] disabled:cursor-not-allowed disabled:opacity-50"
                            }`}
                          >
                            {!isAvailable
                              ? "Already Selected"
                              : isPicked
                                ? "Selected"
                                : "Select Project"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* STEP 4: REGISTRATION SUMMARY & FINAL CONFIRMATION */}
      <section className="mt-8 rounded-3xl border border-[#1a2b4a]/15 bg-white p-5 shadow-sm sm:p-7">
        <div className="border-b border-[#e6dec8] pb-4">
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#c9a227]">
            Step 4 of 4
          </span>
          <h2 className="mt-1 font-heading text-xl font-bold text-[#1a2b4a] sm:text-2xl">
            Registration Summary &amp; Final Confirmation
          </h2>
          <p className="mt-1 text-sm text-[#556070]">
            Verify all details carefully. Once submitted, your team and selected problem statement
            are locked and cannot be changed without administrator approval.
          </p>
        </div>

        {!selectedTeam || selectedTeam.isRegistered || !selectedProject ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#e6dec8] bg-[#fbf8ed] p-6 text-sm text-[#556070]">
            {!selectedTeam ? (
              <p>Select your pre-assigned team in Step 1 and an available problem statement in Step 3 to review your registration summary.</p>
            ) : selectedTeam.isRegistered ? (
              <p>
                {formatTeamNum(selectedTeam.teamNumber)} is already registered. Use the &ldquo;View
                Team Registration&rdquo; panel in Step 2 to inspect your receipt.
              </p>
            ) : (
              <p>
                <strong>{formatTeamNum(selectedTeam.teamNumber)}</strong> is selected. Now choose
                one <strong>Available</strong> problem statement from Step 3 above to continue.
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitRegistration} className="mt-6 space-y-6">
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#e6dec8] bg-[#fbf8ed] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#c9a227]">
                  Team &amp; Approved Members
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="font-heading text-xl font-bold text-[#1a2b4a]">
                    {formatTeamNum(selectedTeam.teamNumber)}
                  </span>
                  <span className="rounded-full bg-[#1a2b4a] px-2.5 py-0.5 text-xs font-semibold text-white">
                    {selectedTeam.group}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#1a2b4a] ring-1 ring-[#e6dec8]">
                    Total Members: {selectedTeam.expectedMemberCount}
                  </span>
                </div>

                <ul className="mt-4 space-y-2.5">
                  {selectedTeam.members.map((m) => (
                    <li
                      key={m.slotOrder}
                      className="flex flex-col justify-between gap-1 rounded-xl border border-[#e6dec8] bg-white px-3.5 py-2.5 text-sm sm:flex-row sm:items-center"
                    >
                      <span className="font-semibold text-[#1a2b4a]">
                        {m.slotOrder}. {m.fullName}
                      </span>
                      <span className="font-mono text-xs text-[#556070]">
                        {(memberRegInputs[m.slotOrder] ?? "").trim() || "PENDING VERIFICATION"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#e6dec8] bg-[#fbf8ed] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#c9a227]">
                  Selected Problem Statement
                </p>
                <h3 className="mt-2 font-heading text-xl font-bold text-[#1a2b4a]">
                  {formatProjectNum(selectedProject.projectNumber)}. {selectedProject.title}
                </h3>
                <p className="mt-1 text-xs font-semibold text-[#a68318]">
                  Category {selectedProject.categoryCode} &mdash; {selectedProject.categoryName}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#556070]">
                  {selectedProject.problemStatement}
                </p>
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <span>{submitError}</span>
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#e6dec8] bg-[#fbf8ed]/70 p-4 text-sm text-[#1a2b4a]">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#1a2b4a] accent-[#1a2b4a]"
              />
              <span className="font-medium">
                I confirm that the selected team members and project details are correct.
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[#556070]">
                {portalOpen
                  ? "Submitting commits your registration atomically and locks this problem statement for your team."
                  : "Submissions are disabled until the administrator verifies the 3 pending lateral-entry register numbers."}
              </p>

              <button
                type="submit"
                disabled={!portalOpen || !confirmed || submitting}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1a2b4a] px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#132038] hover:shadow disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ClipboardCheck className="h-4 w-4 text-[#c9a227]" />
                {submitting ? "Submitting Registration..." : "Confirm Project Registration"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
