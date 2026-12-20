"use client";

import Link from "next/link";
import { ArrowRight, Briefcase, LayoutDashboard, UserRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ROLE_DEFAULT_ROUTES, ROLE_LABELS } from "@/lib/navigation";

export default function HomeQuickLinks() {
  const { user, isLoading } = useAuth();

  const dashboardHref =
    !isLoading && user ? ROLE_DEFAULT_ROUTES[user.role] : "/dashboard";
  const dashboardTitle =
    !isLoading && user
      ? `${ROLE_LABELS[user.role]} Dashboard`
      : "Role Dashboards";
  const dashboardDesc =
    !isLoading && user
      ? user.role === "CANDIDATE"
        ? "Manage your profile, private resumes, and applications."
        : "Manage job postings, hiring pipelines, and team workflows."
      : "Sign in as Candidate, HR, or Admin to open your workspace.";

  return (
    <section className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
      <Link
        href="/jobs"
        className="group rounded-2xl bg-[#181a20] border border-white/8 p-5 transition-all hover:border-[#05d686]/40"
      >
        <div className="flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#05d686]/10 border border-[#05d686]/20 text-[#05d686]">
            <Briefcase className="h-5 w-5" aria-hidden="true" />
          </div>
          <ArrowRight
            className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#05d686]"
            aria-hidden="true"
          />
        </div>
        <h2 className="mt-4 text-base font-bold text-white group-hover:text-[#05d686] transition-colors">
          Browse Published Jobs
        </h2>
        <p className="mt-1 text-xs text-slate-400 leading-relaxed">
          Search open roles, filter by department or type, and compare your resume
          directly.
        </p>
      </Link>

      <Link
        href={dashboardHref}
        className="group rounded-2xl bg-[#181a20] border border-white/8 p-5 transition-all hover:border-[#05d686]/40"
      >
        <div className="flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
            <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
          </div>
          <ArrowRight
            className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#05d686]"
            aria-hidden="true"
          />
        </div>
        <h2 className="mt-4 text-base font-bold text-white group-hover:text-[#05d686] transition-colors">
          {dashboardTitle}
        </h2>
        <p className="mt-1 text-xs text-slate-400 leading-relaxed">
          {dashboardDesc}
        </p>
      </Link>

      <Link
        href={!isLoading && user?.role === "CANDIDATE" ? "/dashboard/candidate" : !isLoading && (user?.role === "HR" || user?.role === "ADMIN") ? "/dashboard/jobs" : "/signup"}
        className="group rounded-2xl bg-[#181a20] border border-white/8 p-5 transition-all hover:border-[#05d686]/40"
      >
        <div className="flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
            <UserRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <ArrowRight
            className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#05d686]"
            aria-hidden="true"
          />
        </div>
        <h2 className="mt-4 text-base font-bold text-white group-hover:text-[#05d686] transition-colors">
          {!isLoading && user?.role === "CANDIDATE"
            ? "Profile & Resumes"
            : !isLoading && (user?.role === "HR" || user?.role === "ADMIN")
            ? "Manage Job Postings"
            : "Candidate Sign Up"}
        </h2>
        <p className="mt-1 text-xs text-slate-400 leading-relaxed">
          {!isLoading && user?.role === "CANDIDATE"
            ? "Update your headline, skills, and privately stored resumes."
            : !isLoading && (user?.role === "HR" || user?.role === "ADMIN")
            ? "Create, edit, publish, close, and archive company openings."
            : "Create an account to save resumes privately and track applications."}
        </p>
      </Link>
    </section>
  );
}
