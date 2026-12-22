"use client";

import { Suspense } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import CandidateProfileClient from "@/components/candidate/CandidateProfileClient";
import { LoadingSpinner } from "@/components/ui";

export default function CandidateDashboardPage() {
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
        <CandidateProfileClient />
      </Suspense>
    </ProtectedRoute>
  );
}
