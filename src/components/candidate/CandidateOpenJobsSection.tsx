"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Building2, DollarSign, MapPin } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DEMO_JOBS } from "@/lib/demoData";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatSalaryRange,
  listJobs,
  type Job,
} from "@/lib/jobs";
import ApplyJobModal from "@/components/jobs/ApplyJobModal";
import { EmptyState, LoadingSpinner, StatusBadge } from "@/components/ui";

interface CandidateOpenJobsSectionProps {
  onApplied?: () => void;
}

export default function CandidateOpenJobsSection({
  onApplied,
}: CandidateOpenJobsSectionProps) {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [applyTarget, setApplyTarget] = useState<Job | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await listJobs({ status: "published", limit: 12 });
        if (active) setJobs(res.jobs);
      } catch {
        if (active) {
          setJobs(DEMO_JOBS.filter((j) => j.status === "published"));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="space-y-4 border-t border-white/8 pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Open Positions</h2>
          <p className="mt-1 text-sm text-slate-400">
            Live published jobs from HR teams—apply directly with your saved
            resumes.
          </p>
        </div>
        <Link
          href="/jobs"
          className="text-xs font-semibold text-[#05d686] hover:underline"
        >
          View All Jobs →
        </Link>
      </div>

      {loading ? (
        <LoadingSpinner size="sm" label="Loading published jobs..." />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" />}
          title="No published jobs right now"
          description="Check back soon for new openings."
          className="py-8"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="rounded-2xl bg-[#181a20] border border-white/8 p-5 flex flex-col justify-between gap-4 hover:border-[#05d686]/35 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/jobs/${encodeURIComponent(job.id)}`}
                    className="text-base font-bold text-white hover:text-[#05d686] transition-colors"
                  >
                    {job.title}
                  </Link>
                  <StatusBadge
                    status="info"
                    label={EMPLOYMENT_TYPE_LABELS[job.employmentType]}
                    variant="info"
                    dot={false}
                  />
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#05d686]" />
                    {job.companyName}
                  </span>
                  {job.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {job.location}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5 text-[#05d686]" />
                    {formatSalaryRange(
                      job.salaryMin,
                      job.salaryMax,
                      job.currency
                    )}
                  </span>
                </div>

                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                  {job.description}
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-2 border-t border-white/6">
                {user?.role === "CANDIDATE" ? (
                  <button
                    type="button"
                    onClick={() => setApplyTarget(job)}
                    className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs font-bold text-[#0d1410] transition-colors cursor-pointer"
                  >
                    Apply Now
                  </button>
                ) : (
                  <Link
                    href={`/jobs/${encodeURIComponent(job.id)}`}
                    className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs font-bold text-[#0d1410] transition-colors"
                  >
                    View &amp; Apply
                  </Link>
                )}
                <Link
                  href={`/jobs/${encodeURIComponent(job.id)}`}
                  className="rounded-xl border border-white/10 bg-[#1c1f26] px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white transition-colors"
                >
                  Details
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {applyTarget && (
        <ApplyJobModal
          jobId={applyTarget.id}
          jobTitle={applyTarget.title}
          companyName={applyTarget.companyName}
          onClose={() => setApplyTarget(null)}
          onSubmitted={() => {
            onApplied?.();
          }}
        />
      )}
    </section>
  );
}
