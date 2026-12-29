"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import ManageJobsClient from "@/components/jobs/ManageJobsClient";

export default function DashboardJobsPage() {
  return (
    <ProtectedRoute allowedRoles={["HR", "ADMIN"]}>
      <ManageJobsClient />
    </ProtectedRoute>
  );
}
