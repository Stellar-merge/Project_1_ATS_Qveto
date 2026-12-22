"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    router.push("/login");
  };

  return (
    <header className="static w-full bg-[#111317] border-b border-white/[0.06]">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6">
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
          <nav className="hidden sm:flex items-center space-x-7 text-[14px] font-medium text-slate-300">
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

            {!isLoading && user ? (
              <>
                <Link
                  href="/dashboard"
                  className="text-slate-300 hover:text-[#05d686] transition-colors"
                >
                  Dashboard
                </Link>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[#05d686]/10 text-[#05d686] border border-[#05d686]/25">
                  {user.fullName.split(" ")[0]} · {user.role}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 text-slate-300 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-slate-300 hover:text-[#05d686] transition-colors"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="bg-[#05d686] hover:bg-[#04be77] text-[#0d1410] font-semibold px-5 py-2 rounded-xl transition-all shadow-[0_0_20px_rgba(5,214,134,0.2)] hover:shadow-[0_0_25px_rgba(5,214,134,0.35)] active:scale-95"
                >
                  Sign Up
                </Link>
              </>
            )}
          </nav>

          {/* Mobile menu button */}
          <div className="flex sm:hidden items-center gap-3">
            {!isLoading && user ? (
              <Link
                href="/dashboard"
                className="bg-[#05d686] text-[#0d1410] text-xs font-semibold px-3.5 py-2 rounded-lg"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                href="/signup"
                className="bg-[#05d686] text-[#0d1410] text-xs font-semibold px-4 py-2 rounded-lg"
              >
                Sign Up
              </Link>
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
        <div className="sm:hidden bg-[#181a20] border-b border-white/[0.08] px-6 pt-2 pb-6 space-y-3 shadow-2xl">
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
          {!isLoading && user ? (
            <>
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-slate-300 hover:text-[#05d686]"
              >
                Dashboard ({user.role})
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="block w-full text-left py-2 text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-slate-300 hover:text-[#05d686]"
            >
              Login
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
