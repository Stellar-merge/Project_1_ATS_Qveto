"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { LoadingSpinner } from "@/components/ui";

export default function AuthCompletePage() {
  const router = useRouter();
  const { exchangeSupabaseToken } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const finishOAuth = async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data, error: sessionErr } = await supabase.auth.getSession();
        if (sessionErr || !data.session?.access_token) {
          throw new Error(
            sessionErr?.message ?? "No Supabase OAuth session found."
          );
        }

        await exchangeSupabaseToken(data.session.access_token);
        if (active) {
          router.replace("/dashboard/candidate");
        }
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to finish Google sign-in."
        );
      }
    };

    void finishOAuth();
    return () => {
      active = false;
    };
  }, [exchangeSupabaseToken, router]);

  if (error) {
    return (
      <div className="min-h-screen bg-[#111317] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-[#181a20] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <h1 className="text-lg font-bold text-white">Google Sign-In Issue</h1>
          <p className="text-sm text-rose-300">{error}</p>
          <Link
            href="/login"
            className="inline-block rounded-xl bg-[#05d686] px-5 py-2.5 text-sm font-bold text-[#0d1410]"
          >
            Back to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#111317] flex items-center justify-center">
      <LoadingSpinner size="lg" label="Completing Google sign-in..." centered />
    </div>
  );
}
