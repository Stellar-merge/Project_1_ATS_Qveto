"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import ManageOffersClient from "@/components/offers/ManageOffersClient";

export default function DashboardOffersPage() {
  return (
    <ProtectedRoute allowedRoles={["HR", "ADMIN"]}>
      <ManageOffersClient />
    </ProtectedRoute>
  );
}
