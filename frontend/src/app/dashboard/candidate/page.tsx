"use client";

import { Suspense, useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import CandidateProfileClient from "@/components/candidate/CandidateProfileClient";
import CandidateOffersClient from "@/components/candidate/CandidateOffersClient";
import CandidateOpenJobsSection from "@/components/candidate/CandidateOpenJobsSection";
import { LoadingSpinner } from "@/components/ui";

export default function CandidateDashboardPage() {
  const [appsRefreshKey, setAppsRefreshKey] = useState(0);

  return (
    <ProtectedRoute allowedRoles={["CANDIDATE"]}>
      <Suspense
        fallback={
          <LoadingSpinner
            size="lg"
            label="Loading candidate workspace..."
            centered
          />
        }
      >
        <div className="space-y-10" key={appsRefreshKey}>
          <CandidateProfileClient />

          <CandidateOpenJobsSection
            onApplied={() => setAppsRefreshKey((k) => k + 1)}
          />

          <section className="space-y-4 border-t border-white/8 pt-8">
            <div>
              <h2 className="text-xl font-bold text-white">
                Offers &amp; Onboarding
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Review formal offer letters, submit your decision, and track your
                onboarding checklist.
              </p>
            </div>
            <CandidateOffersClient />
          </section>
        </div>
      </Suspense>
    </ProtectedRoute>
  );
}
