"use client";

import React, { useState } from "react";
import { Building2, ShieldCheck, Users } from "lucide-react";
import { StatusBadge } from "@/components/ui";

interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  role: "ADMIN" | "HR" | "CANDIDATE";
  company: string;
  active: boolean;
}

const INITIAL_USERS: AdminUserRow[] = [
  {
    id: "u-1",
    fullName: "Taylor Morgan",
    email: "admin.demo@ats-qveto.invalid",
    role: "ADMIN",
    company: "Qveto Systems Inc.",
    active: true,
  },
  {
    id: "u-2",
    fullName: "Casey Patel",
    email: "hr.qveto@ats-qveto.invalid",
    role: "HR",
    company: "Qveto Systems Inc.",
    active: true,
  },
  {
    id: "u-3",
    fullName: "Devon Brooks",
    email: "hr.northstar@ats-qveto.invalid",
    role: "HR",
    company: "Northstar Cloud Labs",
    active: true,
  },
  {
    id: "u-4",
    fullName: "Alex Rivera",
    email: "alex.rivera@ats-qveto.invalid",
    role: "CANDIDATE",
    company: "—",
    active: true,
  },
  {
    id: "u-5",
    fullName: "Priya Nair",
    email: "priya.nair@ats-qveto.invalid",
    role: "CANDIDATE",
    company: "—",
    active: true,
  },
];

export default function AdminOverviewClient() {
  const [users, setUsers] = useState<AdminUserRow[]>(INITIAL_USERS);

  const toggleActive = (id: string) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === id ? { ...u, active: !u.active } : u))
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Admin Overview
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage platform users, role assignments, and participating companies.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#181a20] border border-white/8 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Total Users</span>
            <Users className="w-4 h-4 text-[#05d686]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{users.length}</p>
        </div>
        <div className="rounded-2xl bg-[#181a20] border border-white/8 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Organizations</span>
            <Building2 className="w-4 h-4 text-sky-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">2</p>
        </div>
        <div className="rounded-2xl bg-[#181a20] border border-white/8 p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>RBAC Enforcement</span>
            <ShieldCheck className="w-4 h-4 text-[#05d686]" />
          </div>
          <p className="mt-2 text-sm font-semibold text-[#05d686]">
            ADMIN · HR · CANDIDATE
          </p>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl bg-[#181a20] border border-white/8 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/7">
          <h2 className="text-sm font-bold text-white">User &amp; Role Directory</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/7 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3 px-5">User</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6 text-sm">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 px-5">
                    <p className="font-semibold text-white">{u.fullName}</p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge
                      status={u.role}
                      variant={
                        u.role === "ADMIN"
                          ? "success"
                          : u.role === "HR"
                          ? "info"
                          : "neutral"
                      }
                    />
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-300">
                    {u.company}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge
                      status={u.active ? "active" : "inactive"}
                      variant={u.active ? "success" : "danger"}
                    />
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleActive(u.id)}
                      className="rounded-lg border border-white/10 bg-[#1c1f26] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#05d686]/40 cursor-pointer"
                    >
                      {u.active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
