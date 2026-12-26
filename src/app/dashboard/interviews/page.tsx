"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import InterviewsClient from "@/components/interviews/InterviewsClient";

export default function InterviewsPage() {
  return (
    <ProtectedRoute>
      <InterviewsClient />
    </ProtectedRoute>
  );
}
