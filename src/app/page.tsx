import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  Lock,
  ShieldCheck,
  Users,
  BookOpen,
} from "lucide-react";
import { ensureSqliteConcurrencyPragmas, prisma } from "@/lib/db";
import { CATEGORY_DEFINITIONS } from "@/data/seedData";
import { getPortalReadiness } from "@/lib/registration";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSqliteConcurrencyPragmas();

  const [readiness, totalStudents, teams, projects] = await Promise.all([
    getPortalReadiness(),
    prisma.student.count(),
    prisma.team.findMany({
      include: { activeReservation: { select: { id: true } } },
    }),
    prisma.project.findMany({
      include: { activeReservation: { select: { id: true } } },
    }),
  ]);

  const registeredTeams = teams.filter((t) => Boolean(t.activeReservation)).length;
  const availableProjects = projects.filter((p) => !p.activeReservation).length;

  const categoryCounts = CATEGORY_DEFINITIONS.map((cat) => {
    const items = projects.filter((p) => p.categoryCode === cat.code);
    const available = items.filter((p) => !p.activeReservation).length;
    return {
      ...cat,
      total: items.length,
      available,
    };
  });

  return (
    <div className="bg-[#fbf8ed]">
      {/* Hero section matching RAAM Academy aesthetic */}
      <section className="relative overflow-hidden border-b border-[#e6dec8] bg-gradient-to-b from-[#fbf8ed] via-[#fdfbf3] to-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#c9a227]/35 bg-[#f5ecd1]/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#8d6d10]">
                <span className="h-2 w-2 rounded-full bg-[#c9a227]" />
                RAAM Academy &middot; Training Division
              </div>

              <h1 className="font-heading text-4xl font-bold leading-[1.12] tracking-tight text-[#1a2b4a] sm:text-5xl lg:text-[3.25rem]">
                Final Project{" "}
                <span className="text-[#c9a227]">Registration Portal</span>
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-[#556070] sm:text-lg">
                Official capstone problem statement allocation portal for the six-day{" "}
                <strong className="font-semibold text-[#1a2b4a]">
                  n8n AI &amp; Workflow Automation
                </strong>{" "}
                training programme. Each pre-assigned team selects one unique real-world problem
                statement &mdash; atomic server-side locking ensures zero conflicts.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  href="/final-project-registration"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1a2b4a] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#132038] hover:shadow-md"
                >
                  <ClipboardCheck className="h-4 w-4 text-[#c9a227]" />
                  Open Final Project Registration
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#categories"
                  className="inline-flex items-center gap-2 rounded-full border border-[#c9a227]/50 bg-white px-5 py-3.5 text-sm font-semibold text-[#1a2b4a] transition-colors hover:bg-[#f5ecd1]/50"
                >
                  Explore 19 Problem Statements
                </a>
              </div>

              {!readiness.isOpen && (
                <div className="rounded-2xl border border-[#c9a227]/40 bg-[#f5ecd1]/60 px-4 py-3 text-sm text-[#6b520c]">
                  <strong className="font-semibold text-[#1a2b4a]">Pre-Opening Notice:</strong>{" "}
                  {readiness.unverifiedCount} lateral-entry student register number(s) are pending
                  administrator verification. Students may review teams and problem statements now;
                  submission unlocks automatically once verified.
                </div>
              )}
            </div>

            {/* Right stat summary card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-[#e6dec8] bg-white p-6 shadow-md sm:p-8">
                <div className="flex items-center justify-between border-b border-[#e6dec8] pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c9a227]">
                      Live Batch Overview
                    </p>
                    <h2 className="mt-1 font-heading text-xl font-bold text-[#1a2b4a]">
                      n8n Capstone Allocation
                    </h2>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      readiness.isOpen
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    }`}
                  >
                    {readiness.isOpen ? "Portal Open" : "Awaiting Verification"}
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-[#e6dec8] bg-[#fbf8ed] p-4">
                    <p className="text-xs font-medium text-[#556070]">Approved Students</p>
                    <p className="mt-1 font-heading text-3xl font-bold text-[#1a2b4a]">
                      {totalStudents}
                    </p>
                    <p className="mt-1 text-xs text-[#556070]">34 Boys &middot; 19 Girls</p>
                  </div>

                  <div className="rounded-2xl border border-[#e6dec8] bg-[#fbf8ed] p-4">
                    <p className="text-xs font-medium text-[#556070]">Pre-Assigned Teams</p>
                    <p className="mt-1 font-heading text-3xl font-bold text-[#1a2b4a]">
                      {teams.length}
                    </p>
                    <p className="mt-1 text-xs text-[#556070]">15 of 3 &middot; 4 of 2</p>
                  </div>

                  <div className="rounded-2xl border border-[#e6dec8] bg-[#fbf8ed] p-4">
                    <p className="text-xs font-medium text-[#556070]">Available Projects</p>
                    <p className="mt-1 font-heading text-3xl font-bold text-[#a68318]">
                      {availableProjects}
                      <span className="text-base font-normal text-[#556070]">
                        /{projects.length}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-[#556070]">Unique statements</p>
                  </div>

                  <div className="rounded-2xl border border-[#e6dec8] bg-[#fbf8ed] p-4">
                    <p className="text-xs font-medium text-[#556070]">Registered Teams</p>
                    <p className="mt-1 font-heading text-3xl font-bold text-emerald-700">
                      {registeredTeams}
                      <span className="text-base font-normal text-[#556070]">/{teams.length}</span>
                    </p>
                    <p className="mt-1 text-xs text-[#556070]">Confirmed &amp; locked</p>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-2.5 rounded-2xl bg-[#1a2b4a] px-4 py-3 text-xs text-slate-200">
                  <Lock className="h-4 w-4 shrink-0 text-[#c9a227]" />
                  <span>
                    One team per project. First-come, first-served with database-level transactional
                    locking.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four steps section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c9a227]">
            Guided Workflow
          </p>
          <h2 className="mt-2 font-heading text-2xl font-bold text-[#1a2b4a] sm:text-3xl">
            How Final Project Registration Works
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#556070] sm:text-base">
            Follow four clear steps to confirm your pre-approved team and lock your capstone project.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: "01",
              icon: Users,
              title: "Select Your Team",
              desc: "Choose your pre-assigned team number (Team 01 to Team 19). Team composition and size (2 or 3 members) are fixed by the academy roster.",
            },
            {
              step: "02",
              icon: ShieldCheck,
              title: "Verify Members",
              desc: "Review your team's approved student names and verified register numbers. Roster validation blocks mismatches or duplicates.",
            },
            {
              step: "03",
              icon: BookOpen,
              title: "Choose a Problem",
              desc: "Browse all 19 application-based problem statements across Categories A to D and select one Available project.",
            },
            {
              step: "04",
              icon: CheckCircle2,
              title: "Confirm & Lock",
              desc: "Review your summary, tick the confirmation checkbox, and submit once. Both your team and project lock atomically.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-[#e6dec8] bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fbf8ed] text-[#1a2b4a] ring-1 ring-[#e6dec8]">
                    <Icon className="h-5 w-5 text-[#c9a227]" />
                  </div>
                  <span className="font-heading text-xs font-bold tracking-widest text-[#c9a227]">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="mt-4 font-heading text-lg font-bold text-[#1a2b4a]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#556070]">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Four problem categories overview */}
      <section id="categories" className="border-t border-[#e6dec8] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c9a227]">
                Capstone Catalogue
              </p>
              <h2 className="mt-2 font-heading text-2xl font-bold text-[#1a2b4a] sm:text-3xl">
                Four Problem Statement Categories
              </h2>
            </div>
            <Link
              href="/final-project-registration"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1a2b4a] hover:text-[#a68318]"
            >
              View all 19 statements &amp; register
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {categoryCounts.map((cat) => (
              <div
                key={cat.code}
                className="flex flex-col justify-between rounded-2xl border border-[#e6dec8] bg-[#fbf8ed]/65 p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1a2b4a] px-3 py-1 text-xs font-semibold text-white">
                      <Layers className="h-3.5 w-3.5 text-[#c9a227]" />
                      {cat.shortLabel}
                    </span>
                    <span className="text-xs font-semibold text-[#1a2b4a]">
                      {cat.available} of {cat.total} available
                    </span>
                  </div>
                  <h3 className="mt-4 font-heading text-xl font-bold text-[#1a2b4a]">
                    {cat.title}
                  </h3>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-[#e6dec8] pt-4 text-xs text-[#556070]">
                  <span>Application-based n8n AI workflows</span>
                  <Link
                    href={`/final-project-registration?category=${cat.code}`}
                    className="font-semibold text-[#a68318] hover:underline"
                  >
                    Browse Category {cat.code} &rarr;
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
