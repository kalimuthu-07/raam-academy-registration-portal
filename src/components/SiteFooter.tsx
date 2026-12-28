import Link from "next/link";
import { Mail, Phone, MapPin, ShieldCheck } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-[#e6dec8] bg-[#1a2b4a] text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-3">
          {/* Brand */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-[#0e1522] p-1.5 ring-1 ring-[#c9a227]/40">
                <img
                  src="/images/logo.png"
                  alt="RAAM Academy Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="leading-tight">
                <span className="block font-heading text-lg font-bold tracking-tight text-white">
                  RAAM Academy
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#c9a227]">
                  Training Division
                </span>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-slate-300">
              Turning Passion Into Profession. Industry-integrated programmes in AI, Generative AI,
              Agentic AI, n8n Workflow Automation, Robotics, and global certifications.
            </p>
          </div>

          {/* Quick links */}
          <div>
            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-[#c9a227]">
              Portal &amp; Academy Links
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/" className="transition-colors hover:text-white">
                  Portal Home
                </Link>
              </li>
              <li>
                <Link
                  href="/final-project-registration"
                  className="transition-colors hover:text-white"
                >
                  Final Project Registration
                </Link>
              </li>
              <li>
                <a
                  href="https://raamtech.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  RAAM Academy Main Website
                </a>
              </li>
              <li>
                <a
                  href="https://raamtech.com/programs"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  Programs &amp; Curriculum
                </a>
              </li>
              <li className="pt-1">
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-[#c9a227]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Faculty / Admin Login
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-[#c9a227]">
              Contact
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#c9a227]" />
                <a href="mailto:info@raamtech.com" className="hover:text-white">
                  info@raamtech.com
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#c9a227]" />
                <a href="tel:+917558175875" className="hover:text-white">
                  +91 75581 75875
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#c9a227]" />
                <span>
                  26/2 Taylors Estate, 2nd Street, Station View Road, Kodambakkam, Chennai, Tamil
                  Nadu 600024
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>
            &copy; 2026 RAAM Academy &mdash; A Training Division of Raam Techlink Private Limited.
            All rights reserved.
          </p>
          <p>Six-Day n8n AI &amp; Workflow Automation Training Programme</p>
        </div>
      </div>
    </footer>
  );
}
