"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  CalendarClock,
  FileSignature,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import {
  getInitials,
  isNavItemActive,
  ROLE_DEFAULT_ROUTES,
  ROLE_LABELS,
  ROLE_NAV_ITEMS,
  type DashboardNavItem,
  type DashboardUser,
  type NavIconName,
  type UserRole,
} from "@/lib/navigation";
import { StatusBadge } from "@/components/ui";

export interface DashboardShellProps {
  role: UserRole;
  user?: DashboardUser | null;
  title?: string;
  subtitle?: string;
  navItems?: DashboardNavItem[];
  headerActions?: React.ReactNode;
  onLogout?: () => void | Promise<void>;
  children: React.ReactNode;
}

const NAV_ICONS: Record<NavIconName, React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  "shield-check": ShieldCheck,
  briefcase: Briefcase,
  kanban: Kanban,
  "calendar-clock": CalendarClock,
  "file-signature": FileSignature,
  "bar-chart-3": BarChart3,
  "user-round": UserRound,
  search: Search,
  sparkles: Sparkles,
};

function BrandLogo({ href }: { href: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 group focus:outline-none">
      <div className="relative flex h-7 w-7 items-center justify-center text-[#05d686]">
        <svg
          viewBox="0 0 28 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-7 w-7 text-[#05d686]"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="3"
            width="17"
            height="22"
            rx="3"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="7"
            y1="8"
            x2="14"
            y2="8"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="7"
            y1="12"
            x2="16"
            y2="12"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="7"
            y1="16"
            x2="13"
            y2="16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path d="M15 22L24 13L22 11L13 20L12 23L15 22Z" fill="currentColor" />
          <path
            d="M23 10L25 12"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-[18px] font-bold tracking-tight text-white">ATS</span>
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#05d686]">
          Qveto
        </span>
      </div>
    </Link>
  );
}

interface SidebarContentProps {
  role: UserRole;
  user?: DashboardUser | null;
  items: DashboardNavItem[];
  pathname: string;
  onNavigate?: () => void;
  onLogout?: () => void | Promise<void>;
  onCloseMobile?: () => void;
}

function SidebarContent({
  role,
  user,
  items,
  pathname,
  onNavigate,
  onLogout,
  onCloseMobile,
}: SidebarContentProps) {
  const displayName = user?.fullName ?? `${ROLE_LABELS[role]} Workspace`;
  const displayEmail = user?.email ?? "Signed out";
  const initials = getInitials(displayName);

  return (
    <div className="flex h-full flex-col bg-[#181a20] border-r border-white/7">
      <div className="flex h-16 shrink-0 items-center justify-between px-5 border-b border-white/6">
        <BrandLogo href={ROLE_DEFAULT_ROUTES[role]} />
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/6 hover:text-white focus:outline-none focus:ring-2 focus:ring-[#05d686]/50 lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="px-5 pt-4 pb-2">
        <div className="flex items-center justify-between rounded-xl bg-[#1c1f26] border border-white/6 px-3 py-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Workspace
          </span>
          <StatusBadge status={role} label={ROLE_LABELS[role]} />
        </div>
      </div>

      <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {items.map((item) => {
          const active = isNavItemActive(pathname, item);
          const Icon = NAV_ICONS[item.icon];
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                active
                  ? "bg-[#05d686]/12 text-[#05d686] border border-[#05d686]/25 shadow-[0_0_20px_rgba(5,214,134,0.08)]"
                  : "text-slate-300 border border-transparent hover:bg-[#1c1f26] hover:text-white"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  active ? "text-[#05d686]" : "text-slate-400 group-hover:text-slate-200"
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <span className="block truncate">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-white/6 p-3 space-y-2">
        <div className="flex items-center gap-3 rounded-xl bg-[#1c1f26] border border-white/6 px-3 py-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#05d686]/15 text-xs font-bold text-[#05d686] border border-[#05d686]/25">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{displayName}</p>
            <p className="truncate text-xs text-slate-400">
              {user?.companyName ? `${user.companyName} · ${displayEmail}` : displayEmail}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            onClick={onNavigate}
            className="flex-1 rounded-lg border border-white/7 bg-transparent px-3 py-2 text-center text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
          >
            Resume Checker
          </Link>
          {onLogout && (
            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                void onLogout();
              }}
              aria-label="Log out"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DashboardShell({
  role,
  user,
  title,
  subtitle,
  navItems,
  headerActions,
  onLogout,
  children,
}: DashboardShellProps) {
  const pathname = usePathname() ?? "";
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = navItems ?? ROLE_NAV_ITEMS[role];
  const activeItem = items.find((item) => isNavItemActive(pathname, item));
  const resolvedTitle = title ?? activeItem?.label ?? `${ROLE_LABELS[role]} Dashboard`;
  const resolvedSubtitle = subtitle ?? activeItem?.description;

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-[#111317] text-[#f3f4f6] selection:bg-[#05d686]/25 selection:text-[#05d686]">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
        <SidebarContent
          role={role}
          user={user}
          items={items}
          pathname={pathname}
          onLogout={onLogout}
        />
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation drawer"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col shadow-2xl">
            <SidebarContent
              role={role}
              user={user}
              items={items}
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
              onCloseMobile={() => setMobileOpen(false)}
              onLogout={onLogout}
            />
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/6 bg-[#111317]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="rounded-lg border border-white/8 bg-[#181a20] p-2 text-slate-300 transition-colors hover:border-white/15 hover:text-white focus:outline-none focus:ring-2 focus:ring-[#05d686]/50 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-white sm:text-lg">
                {resolvedTitle}
              </h1>
              {resolvedSubtitle && (
                <p className="hidden truncate text-xs text-slate-400 sm:block">
                  {resolvedSubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {headerActions}
            <div className="hidden sm:block">
              <StatusBadge status={role} label={ROLE_LABELS[role]} size="md" />
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
