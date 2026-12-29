"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/lib/api";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

/**
 * Enforces authentication and role-based UI access on all dashboard routes.
 * Unauthenticated users are redirected to /login.
 */
export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      const targetRole =
        allowedRoles?.includes("HR") && !allowedRoles?.includes("CANDIDATE")
          ? "HR"
          : allowedRoles?.includes("CANDIDATE") && !allowedRoles?.includes("HR")
          ? "CANDIDATE"
          : "";
      router.replace(targetRole ? `/login?role=${targetRole}` : "/login");
    }
  }, [isLoading, user, allowedRoles, router]);

  if (isLoading || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-400 text-sm">
        Checking authentication...
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-[#181a20] border border-white/[0.08] rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-sm text-slate-400 mb-6">
            Your signed-in role ({user.role}) does not have permission to view
            this page.
          </p>
          <Link
            href={
              user.role === "HR" ? "/dashboard/hr" : "/dashboard/candidate"
            }
            className="inline-block bg-[#05d686] hover:bg-[#04be77] text-[#0d1410] font-semibold text-sm px-5 py-2.5 rounded-xl transition-all"
          >
            Go to My Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
