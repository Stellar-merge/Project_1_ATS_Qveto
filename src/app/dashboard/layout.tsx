import React, { Suspense } from "react";
import DashboardLayoutClient from "@/components/DashboardLayoutClient";
import { LoadingSpinner } from "@/components/ui";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#111317] flex items-center justify-center">
          <LoadingSpinner size="lg" label="Loading dashboard..." />
        </div>
      }
    >
      <DashboardLayoutClient>{children}</DashboardLayoutClient>
    </Suspense>
  );
}
