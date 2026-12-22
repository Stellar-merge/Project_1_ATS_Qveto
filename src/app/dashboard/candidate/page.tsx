"use client";

import Link from "next/link";
import { ArrowRight, Briefcase, FileCheck2 } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import CandidateOffersClient from "@/components/candidate/CandidateOffersClient";
import { useAuth } from "@/context/AuthContext";

function CandidateDashboardContent() {
  const { user } = useAuth();

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-[#181a20] border border-white/8 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">
            {user?.fullName ? `Welcome, ${user.fullName}` : "Candidate Workspace"}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Review formal offer letters, submit your decision, and track your onboarding checklist.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1c1f26] px-4 py-2 text-xs font-medium text-slate-200 hover:border-[#05d686]/40 hover:text-white"
          >
            <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Browse Jobs</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#05d686]/12 border border-[#05d686]/25 px-4 py-2 text-xs font-semibold text-[#05d686] hover:bg-[#05d686]/20"
          >
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ATS Checker</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <CandidateOffersClient />
    </div>
  );
}

export default function CandidateDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={["CANDIDATE"]}>
      <CandidateDashboardContent />
    </ProtectedRoute>
  );
}
