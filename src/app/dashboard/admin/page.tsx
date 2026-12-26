"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import AdminOverviewClient from "@/components/admin/AdminOverviewClient";

export default function AdminDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <AdminOverviewClient />
    </ProtectedRoute>
  );
}
