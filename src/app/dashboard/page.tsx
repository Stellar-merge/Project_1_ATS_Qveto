"use client";

import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";

export default function DashboardHomePage() {
  const { user } = useAuth();

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#111317] flex flex-col selection:bg-[#05d686]/25 selection:text-[#05d686]">
        <Navbar />
        <main className="flex-1 max-w-[1180px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12">
          <div className="bg-[#181a20] border border-white/[0.08] rounded-[26px] p-6 sm:p-10 shadow-[0_12px_45px_rgba(0,0,0,0.5)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-white">
                  {user?.fullName ? `Welcome, ${user.fullName}` : "Dashboard"}
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Signed in as <span className="text-slate-200">{user?.email}</span>
                </p>
              </div>
              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-[#05d686]/10 text-[#05d686] border border-[#05d686]/25 self-start sm:self-center">
                Role: {user?.role}
              </span>
            </div>

            <div className="bg-[#1c1f26] border border-white/[0.07] rounded-2xl p-6">
              <p className="text-sm text-slate-300 leading-relaxed">
                Authentication and server-side RBAC are active. Role-specific
                workspace modules (Admin Overview, Job Management, HR Pipeline,
                Candidate Dashboard, Interviews, Offers, and Analytics) will be
                mounted here in the upcoming tasks.
              </p>
              <div className="mt-5">
                <Link
                  href="/"
                  className="inline-flex items-center bg-[#05d686] hover:bg-[#04be77] text-[#0d1410] font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition-all"
                >
                  Open ATS Resume Checker
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}
