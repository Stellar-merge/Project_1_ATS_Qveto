import { Suspense } from "react";
import Navbar from "@/components/Navbar";
import JobDetailClient from "@/components/jobs/JobDetailClient";
import { LoadingSpinner } from "@/components/ui";

export default function JobDetailPage() {
  return (
    <div className="min-h-screen bg-[#111317] flex flex-col selection:bg-[#05d686]/25 selection:text-[#05d686]">
      <Navbar />
      <main className="flex-1 max-w-295 w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16">
        <Suspense
          fallback={<LoadingSpinner size="lg" label="Loading job details..." fullHeight />}
        >
          <JobDetailClient />
        </Suspense>
      </main>
      <footer className="w-full py-6 text-center text-xs text-slate-500">
        <p>© 2026 ATS Qveto. All rights reserved.</p>
      </footer>
    </div>
  );
}
