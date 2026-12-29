"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import AnalyticsClient from "@/components/analytics/AnalyticsClient";

export default function AnalyticsPage() {
  return (
    <ProtectedRoute allowedRoles={["HR", "ADMIN"]}>
      <AnalyticsClient />
    </ProtectedRoute>
  );
}
