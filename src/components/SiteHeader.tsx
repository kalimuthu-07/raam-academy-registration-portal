"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, ExternalLink, ClipboardCheck } from "lucide-react";

const ACADEMY_LINKS = [
  { label: "Home", href: "/", external: false },
  { label: "Final Project Registration", href: "/final-project-registration", external: false },
  { label: "Programs", href: "https://raamtech.com/programs", external: true },
  { label: "Certifications", href: "https://raamtech.com/certifications", external: true },
  { label: "About", href: "https://raamtech.com/about", external: true },
  { label: "Contact", href: "https://raamtech.com/contact", external: true },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const isAdminRoute = pathname?.startsWith("/admin");

  return (
    <header className="sticky top-0 z-40 border-b border-[#e6dec8] bg-[#fbf8ed]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-[#0e1522] p-1.5 shadow-sm ring-1 ring-[#c9a227]/30 transition-transform group-hover:scale-[1.02]">
            <img
              src="/images/logo.png"
              alt="RAAM Academy Logo"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="leading-tight">
            <span className="block font-heading text-lg font-bold tracking-tight text-[#1a2b4a]">
              RAAM Academy
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c9a227]">
              Training Division
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-1 rounded-full border border-[#e6dec8] bg-white/85 px-2 py-1.5 shadow-xs lg:flex"
        >
          {ACADEMY_LINKS.map((item) => {
            const active = !item.external && pathname === item.href;
            if (item.external) {
              return (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-medium text-[#556070] transition-colors hover:bg-[#fbf8ed] hover:text-[#1a2b4a]"
                >
                  {item.label}
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              );
            }
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#fbf8ed] font-semibold text-[#a68318] shadow-2xs ring-1 ring-[#c9a227]/30"
                    : "text-[#556070] hover:bg-[#fbf8ed] hover:text-[#1a2b4a]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          {isAdminRoute ? (
            <Link
              href="/final-project-registration"
              className="inline-flex items-center gap-2 rounded-full border border-[#1a2b4a]/20 bg-white px-4 py-2 text-sm font-semibold text-[#1a2b4a] transition-colors hover:bg-[#f4eed9]"
            >
              Student Portal
            </Link>
          ) : (
            <Link
              href="/final-project-registration"
              className="inline-flex items-center gap-2 rounded-full bg-[#c9a227] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#b58f1d] hover:shadow"
            >
              <ClipboardCheck className="h-4 w-4" />
              Register Project
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#e6dec8] bg-white text-[#1a2b4a] shadow-2xs lg:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <div className="border-t border-[#e6dec8] bg-white px-4 py-4 shadow-lg lg:hidden">
          <nav className="flex flex-col gap-1.5">
            {ACADEMY_LINKS.map((item) => {
              const active = !item.external && pathname === item.href;
              if (item.external) {
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#556070] hover:bg-[#fbf8ed] hover:text-[#1a2b4a]"
                  >
                    <span>{item.label}</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                  </a>
                );
              }
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-[#fbf8ed] font-semibold text-[#a68318] ring-1 ring-[#c9a227]/30"
                      : "text-[#1a2b4a] hover:bg-[#fbf8ed]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-2 border-t border-[#e6dec8] pt-3">
              <Link
                href="/final-project-registration"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#c9a227] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <ClipboardCheck className="h-4 w-4" />
                Final Project Registration
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
