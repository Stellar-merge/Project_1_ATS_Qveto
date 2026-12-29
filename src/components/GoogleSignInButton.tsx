"use client";

import React, { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type OAuthRoleChoice = "CANDIDATE" | "HR";

interface GoogleSignInButtonProps {
  selectedRole: OAuthRoleChoice | null;
  onError?: (message: string) => void;
  label?: string;
}

export default function GoogleSignInButton({
  selectedRole,
  onError,
  label = "Continue with Google",
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    if (!selectedRole) {
      onError?.("Please select Candidate or HR before signing in with Google.");
      return;
    }

    setLoading(true);
    try {
      window.localStorage.setItem("ats_pending_role", selectedRole);
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?role=${selectedRole}`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) {
        onError?.(error.message);
        setLoading(false);
      }
    } catch (err) {
      onError?.(
        err instanceof Error ? err.message : "Failed to start Google sign-in."
      );
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      disabled={loading}
      onClick={handleGoogleSignIn}
      className={`w-full inline-flex items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
        selectedRole
          ? "border-[#05d686]/40 bg-[#05d686] hover:bg-[#04be77] text-[#0d1410] shadow-[0_0_20px_rgba(5,214,134,0.2)]"
          : "border-white/12 bg-[#1c1f26] hover:bg-[#232730] text-slate-300"
      }`}
    >
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill={selectedRole ? "#0d1410" : "#4285F4"}
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill={selectedRole ? "#0d1410" : "#34A853"}
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
        />
        <path
          fill={selectedRole ? "#0d1410" : "#FBBC05"}
          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
        />
        <path
          fill={selectedRole ? "#0d1410" : "#EA4335"}
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
        />
      </svg>
      <span>{loading ? "Redirecting to Google..." : label}</span>
    </button>
  );
}
