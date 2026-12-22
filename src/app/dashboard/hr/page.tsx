"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import HrPipelineClient from "@/components/hr/HrPipelineClient";

export default function HrPipelinePage() {
  return (
    <ProtectedRoute allowedRoles={["HR", "ADMIN"]}>
      <HrPipelineClient />
    </ProtectedRoute>
  );
}
