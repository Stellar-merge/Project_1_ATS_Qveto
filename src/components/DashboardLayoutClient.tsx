"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import DashboardShell from "@/components/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { inferRoleFromPath } from "@/lib/navigation";

export interface DashboardLayoutClientProps {
  children: React.ReactNode;
}

export default function DashboardLayoutClient({
  children,
}: DashboardLayoutClientProps) {
  const { user, logout } = useAuth();
  const pathname = usePathname() ?? "";
  const router = useRouter();

  const resolvedRole = inferRoleFromPath(pathname);
  const displayUser = user ?? {
    fullName: resolvedRole === "CANDIDATE" ? "Candidate Demo" : "HR Demo",
    email:
      resolvedRole === "CANDIDATE"
        ? "candidate@qveto.demo"
        : "hr@qveto.demo",
    role: resolvedRole,
    companyName: "Qveto Systems Inc.",
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/");
  };

  return (
    <DashboardShell role={resolvedRole} user={displayUser} onLogout={handleLogout}>
      {children}
    </DashboardShell>
  );
}
