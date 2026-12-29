"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  LogIn,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import GoogleSignInButton, {
  type OAuthRoleChoice,
} from "@/components/GoogleSignInButton";
import { useAuth } from "@/context/AuthContext";

interface RoleAuthCardProps {
  mode: "login" | "signup";
}

export default function RoleAuthCard({ mode }: RoleAuthCardProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlRole = searchParams?.get("role");
  const initialRole: OAuthRoleChoice | null =
    urlRole === "HR" ? "HR" : urlRole === "CANDIDATE" ? "CANDIDATE" : null;

  const [selectedRole, setSelectedRole] = useState<OAuthRoleChoice | null>(
    initialRole
  );
  const [error, setError] = useState<string | null>(
    searchParams?.get("error") ?? null
  );

  useEffect(() => {
    if (!isLoading && user) {
      if (user.role === "HR") {
        router.replace("/dashboard/hr");
      } else {
        router.replace("/dashboard/candidate");
      }
    }
  }, [isLoading, user, router]);

  const isSignup = mode === "signup";
  const Icon = isSignup ? UserPlus : LogIn;

  return (
    <div className="w-full max-w-md bg-[#181a20] border border-white/8 rounded-3xl p-7 sm:p-9 shadow-[0_12px_45px_rgba(0,0,0,0.5)]">
      <div className="flex items-center gap-2.5 mb-2">
        <div className="w-9 h-9 rounded-xl bg-[#05d686]/10 border border-[#05d686]/20 text-[#05d686] flex items-center justify-center">
          <Icon className="w-4 h-4" />
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          {isSignup ? "Create Account" : "Sign in to ATS"}
        </h1>
      </div>
      <p className="text-sm text-slate-400 mb-6">
        First choose whether you are signing in as a{" "}
        <strong className="text-slate-200">Candidate / Employee</strong> or{" "}
        <strong className="text-slate-200">HR</strong>, then continue with
        Google.
      </p>

      {error && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Required 2-way Role Selection */}
      <div className="space-y-2.5 mb-6">
        <span className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
          1. Select Your Role
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedRole("CANDIDATE");
              setError(null);
            }}
            className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
              selectedRole === "CANDIDATE"
                ? "border-[#05d686] bg-[#05d686]/10 shadow-[0_0_20px_rgba(5,214,134,0.12)]"
                : "border-white/10 bg-[#13151b] hover:border-white/25"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <UserRound
                className={`w-5 h-5 ${
                  selectedRole === "CANDIDATE"
                    ? "text-[#05d686]"
                    : "text-slate-400"
                }`}
              />
              {selectedRole === "CANDIDATE" && (
                <CheckCircle2 className="w-4 h-4 text-[#05d686]" />
              )}
            </div>
            <p className="text-sm font-bold text-white">Candidate</p>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
              Employee / Applicant — apply to jobs &amp; track offers
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRole("HR");
              setError(null);
            }}
            className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
              selectedRole === "HR"
                ? "border-[#05d686] bg-[#05d686]/10 shadow-[0_0_20px_rgba(5,214,134,0.12)]"
                : "border-white/10 bg-[#13151b] hover:border-white/25"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <Users
                className={`w-5 h-5 ${
                  selectedRole === "HR" ? "text-[#05d686]" : "text-slate-400"
                }`}
              />
              {selectedRole === "HR" && (
                <CheckCircle2 className="w-4 h-4 text-[#05d686]" />
              )}
            </div>
            <p className="text-sm font-bold text-white">HR</p>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
              Recruiter — post jobs, review pipeline &amp; hire
            </p>
          </button>
        </div>
      </div>

      {/* Step 2: Google Sign-In */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
          2. Authenticate with Google
        </span>
        <GoogleSignInButton
          selectedRole={selectedRole}
          label={
            selectedRole
              ? `${isSignup ? "Sign up" : "Continue"} as ${
                  selectedRole === "HR" ? "HR" : "Candidate"
                } with Google`
              : isSignup
              ? "Select a role above to Sign up"
              : "Select a role above to Sign in"
          }
          onError={(msg) => setError(msg)}
        />
      </div>

      <p className="text-xs text-slate-400 text-center mt-6">
        {isSignup ? "Already have an account?" : "New to ATS?"}{" "}
        <Link
          href={isSignup ? "/login" : "/signup"}
          className="text-[#05d686] font-semibold hover:underline"
        >
          {isSignup ? "Sign in with Google" : "Sign up with Google"}
        </Link>
      </p>
    </div>
  );
}
