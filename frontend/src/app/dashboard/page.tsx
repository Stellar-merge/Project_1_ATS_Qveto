"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { StatusBadge } from "@/components/ui";
import { ROLE_LABELS, ROLE_NAV_ITEMS } from "@/lib/navigation";

export default function DashboardHomePage() {
  const { user } = useAuth();
  const role = user?.role ?? "CANDIDATE";
  const modules = ROLE_NAV_ITEMS[role];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-[#181a20] border border-white/8 p-6 sm:p-8 shadow-[0_12px_45px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-white">
              {user?.fullName ? `Welcome, ${user.fullName}` : "Dashboard"}
            </h2>
            {user?.email && (
              <p className="text-sm text-slate-400 mt-1">
                Signed in as <span className="text-slate-200">{user.email}</span>
              </p>
            )}
          </div>
          <StatusBadge
            status={role}
            label={`Role: ${ROLE_LABELS[role]}`}
            size="md"
            className="self-start sm:self-center"
          />
        </div>

        <p className="mt-5 text-sm text-slate-300 leading-relaxed max-w-2xl">
          Authentication and server-side RBAC are active. Choose a workspace
          module below or from the navigation sidebar.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex items-center justify-between rounded-xl bg-[#1c1f26] border border-white/7 px-4 py-3.5 transition-all hover:border-[#05d686]/40"
            >
              <div className="min-w-0 pr-3">
                <p className="truncate text-sm font-semibold text-white group-hover:text-[#05d686] transition-colors">
                  {item.label}
                </p>
                {item.description && (
                  <p className="truncate text-xs text-slate-400 mt-0.5">
                    {item.description}
                  </p>
                )}
              </div>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-[#05d686]"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>

        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex items-center bg-[#05d686] hover:bg-[#04be77] text-[#0d1410] font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition-all"
          >
            Open ATS Resume Checker
          </Link>
        </div>
      </section>
    </div>
  );
}
