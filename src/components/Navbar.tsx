"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  LogOut,
  Menu,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const ROLE_OPTIONS = [
  {
    label: "Candidate",
    href: "/dashboard/candidate",
    icon: UserRound,
  },
  {
    label: "HR",
    href: "/dashboard/hr",
    icon: Users,
  },
] as const;

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setRoleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    router.push("/login");
  };

  return (
    <header className="static w-full bg-[#111317] border-b border-white/6">
      <div className="max-w-295 mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="relative w-7 h-7 flex items-center justify-center text-[#05d686]">
              <svg
                viewBox="0 0 28 28"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-7 h-7 text-[#05d686]"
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
                <path
                  d="M15 22L24 13L22 11L13 20L12 23L15 22Z"
                  fill="currentColor"
                />
                <path
                  d="M23 10L25 12"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span className="text-[20px] font-bold tracking-tight text-white">
              ATS
            </span>
          </Link>

          {/* Desktop Nav Items */}
          <nav className="hidden sm:flex items-center space-x-6 text-[14px] font-medium text-slate-300">
            <Link
              href="/"
              className="text-slate-300 hover:text-[#05d686] transition-colors"
            >
              Home
            </Link>
            <Link
              href="/jobs"
              className="text-slate-300 hover:text-[#05d686] transition-colors"
            >
              Jobs
            </Link>
            <Link
              href="/about"
              className="text-slate-300 hover:text-[#05d686] transition-colors"
            >
              About Us
            </Link>

            {/* Right Section: Role Dropdown + Auth */}
            <div className="flex items-center gap-3 pl-2">
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setRoleMenuOpen((prev) => !prev)}
                  aria-expanded={roleMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#181a20] hover:border-[#05d686]/45 px-3.5 py-2 text-[13px] font-medium text-slate-200 transition-colors cursor-pointer"
                >
                  <span>Portals</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      roleMenuOpen ? "rotate-180 text-[#05d686]" : ""
                    }`}
                  />
                </button>

                {roleMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-44 rounded-xl bg-[#181a20] border border-white/10 shadow-2xl py-1.5 z-50"
                  >
                    {ROLE_OPTIONS.map((option) => {
                      const Icon = option.icon;
                      const targetHref =
                        !isLoading && user
                          ? option.href
                          : option.label === "HR"
                          ? "/login?role=HR"
                          : "/login?role=CANDIDATE";
                      return (
                        <Link
                          key={option.label}
                          href={targetHref}
                          role="menuitem"
                          onClick={() => setRoleMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-200 hover:bg-[#05d686]/10 hover:text-[#05d686] transition-colors"
                        >
                          <Icon className="w-4 h-4 text-[#05d686]" />
                          <span>{option.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              {!isLoading && user ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#05d686]/10 text-[#05d686] border border-[#05d686]/25">
                    {user.fullName.split(" ")[0]} · {user.role}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-2 text-[13px] font-medium text-rose-300 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="rounded-xl border border-white/10 bg-[#181a20] hover:border-white/25 px-4 py-2 text-[13px] font-medium text-slate-200 hover:text-white transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    className="bg-[#05d686] hover:bg-[#04be77] text-[#0d1410] font-semibold px-4 py-2 rounded-xl text-[13px] transition-all shadow-[0_0_20px_rgba(5,214,134,0.2)] hover:shadow-[0_0_25px_rgba(5,214,134,0.35)] active:scale-95"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </nav>

          {/* Mobile menu button */}
          <div className="flex sm:hidden items-center gap-2">
            {!isLoading && user ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs font-semibold px-3 py-2 rounded-lg cursor-pointer"
              >
                Logout
              </button>
            ) : (
              <>
                <Link
                  href="/login"
                  className="border border-white/15 text-slate-200 text-xs font-semibold px-3 py-2 rounded-lg"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="bg-[#05d686] text-[#0d1410] text-xs font-semibold px-3 py-2 rounded-lg"
                >
                  Sign Up
                </Link>
              </>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-300 hover:text-white focus:outline-none"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="sm:hidden bg-[#181a20] border-b border-white/8 px-6 pt-2 pb-6 space-y-2 shadow-2xl">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-slate-300 hover:text-[#05d686]"
          >
            Home
          </Link>
          <Link
            href="/jobs"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-slate-300 hover:text-[#05d686]"
          >
            Jobs
          </Link>
          <Link
            href="/about"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-slate-300 hover:text-[#05d686]"
          >
            About Us
          </Link>

          <div className="pt-2 border-t border-white/10 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 pb-1">
              Portals
            </p>
            {ROLE_OPTIONS.map((option) => {
              const targetHref =
                !isLoading && user
                  ? option.href
                  : option.label === "HR"
                  ? "/login?role=HR"
                  : "/login?role=CANDIDATE";
              return (
                <Link
                  key={option.label}
                  href={targetHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 text-slate-300 hover:text-[#05d686]"
                >
                  {option.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
