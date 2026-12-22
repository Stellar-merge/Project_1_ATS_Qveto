"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import DashboardShell from "@/components/DashboardShell";
import ProtectedRoute from "@/components/ProtectedRoute";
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

  const resolvedRole = user?.role ?? inferRoleFromPath(pathname);

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <ProtectedRoute>
      <DashboardShell role={resolvedRole} user={user} onLogout={handleLogout}>
        {children}
      </DashboardShell>
    </ProtectedRoute>
  );
}
