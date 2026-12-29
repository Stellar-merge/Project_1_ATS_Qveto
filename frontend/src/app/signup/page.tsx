"use client";

import React, { Suspense } from "react";
import Navbar from "@/components/Navbar";
import RoleAuthCard from "@/components/RoleAuthCard";
import { LoadingSpinner } from "@/components/ui";

export default function SignUpPage() {
  return (
    <div className="min-h-screen bg-[#111317] flex flex-col selection:bg-[#05d686]/25 selection:text-[#05d686]">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Suspense
          fallback={<LoadingSpinner size="lg" label="Loading sign up..." centered />}
        >
          <RoleAuthCard mode="signup" />
        </Suspense>
      </main>
    </div>
  );
}
