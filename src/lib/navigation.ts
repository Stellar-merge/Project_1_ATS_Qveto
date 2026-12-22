import type { UserRole } from "@/lib/api";

export type { UserRole };

export type NavIconName =
  | "layout-dashboard"
  | "shield-check"
  | "briefcase"
  | "kanban"
  | "calendar-clock"
  | "file-signature"
  | "bar-chart-3"
  | "user-round"
  | "search"
  | "sparkles";

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: NavIconName;
  description?: string;
  exact?: boolean;
}

export interface DashboardUser {
  fullName: string;
  email: string;
  role: UserRole;
  companyName?: string | null;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Admin",
  HR: "HR",
  CANDIDATE: "Candidate",
};

export const ROLE_DEFAULT_ROUTES: Record<UserRole, string> = {
  ADMIN: "/dashboard/admin",
  HR: "/dashboard/hr",
  CANDIDATE: "/dashboard/candidate",
};

export const ROLE_NAV_ITEMS: Record<UserRole, DashboardNavItem[]> = {
  ADMIN: [
    {
      label: "Admin Overview",
      href: "/dashboard/admin",
      icon: "shield-check",
      description: "Users, roles & company settings",
    },
    {
      label: "Jobs",
      href: "/dashboard/jobs",
      icon: "briefcase",
      description: "Create & manage job postings",
    },
    {
      label: "Pipeline",
      href: "/dashboard/hr",
      icon: "kanban",
      description: "All candidate applications",
    },
    {
      label: "Interviews",
      href: "/dashboard/interviews",
      icon: "calendar-clock",
      description: "Schedules & feedback",
    },
    {
      label: "Offers",
      href: "/dashboard/offers",
      icon: "file-signature",
      description: "Offer letters & onboarding",
    },
    {
      label: "Analytics",
      href: "/dashboard/analytics",
      icon: "bar-chart-3",
      description: "Hiring funnel metrics",
    },
  ],
  HR: [
    {
      label: "Pipeline",
      href: "/dashboard/hr",
      icon: "kanban",
      description: "Review & move candidates",
    },
    {
      label: "Jobs",
      href: "/dashboard/jobs",
      icon: "briefcase",
      description: "Manage open positions",
    },
    {
      label: "Interviews",
      href: "/dashboard/interviews",
      icon: "calendar-clock",
      description: "Schedule & record feedback",
    },
    {
      label: "Offers",
      href: "/dashboard/offers",
      icon: "file-signature",
      description: "Offers & onboarding tasks",
    },
    {
      label: "Analytics",
      href: "/dashboard/analytics",
      icon: "bar-chart-3",
      description: "Company hiring metrics",
    },
  ],
  CANDIDATE: [
    {
      label: "My Applications",
      href: "/dashboard/candidate",
      icon: "layout-dashboard",
      description: "Track status, profile & offers",
    },
    {
      label: "Interviews",
      href: "/dashboard/interviews",
      icon: "calendar-clock",
      description: "Upcoming interview schedule",
    },
    {
      label: "Browse Jobs",
      href: "/jobs",
      icon: "search",
      description: "Explore published openings",
    },
    {
      label: "ATS Checker",
      href: "/",
      icon: "sparkles",
      description: "Scan resume against a job",
      exact: true,
    },
  ],
};

export function inferRoleFromPath(pathname: string): UserRole {
  if (pathname.startsWith("/dashboard/admin")) return "ADMIN";
  if (pathname.startsWith("/dashboard/candidate")) return "CANDIDATE";
  return "HR";
}

export function isNavItemActive(pathname: string, item: DashboardNavItem): boolean {
  if (item.exact || item.href === "/") {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
