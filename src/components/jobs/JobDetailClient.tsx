"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  DollarSign,
  MapPin,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  EMPLOYMENT_TYPE_LABELS,
  formatJobDate,
  formatSalaryRange,
  getJobById,
  type Job,
} from "@/lib/jobs";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
} from "@/components/ui";
import ApplyJobModal from "@/components/jobs/ApplyJobModal";
import { DEMO_JOBS } from "@/lib/demoData";

export default function JobDetailClient() {
  const params = useParams<{ id: string }>();
  const jobId = typeof params?.id === "string" ? params.id : "";
  const { user } = useAuth();

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [applyOpen, setApplyOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadJob = async () => {
      if (!jobId) {
        setError("Invalid job identifier.");
        setErrorStatus(400);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setErrorStatus(null);
      try {
        const data = await getJobById(jobId);
        if (!active) return;
        setJob(data.job);
      } catch (err) {
        if (!active) return;
        const demoJob = DEMO_JOBS.find((j) => j.id === jobId) ?? null;
        if (!(err instanceof ApiError) && demoJob) {
          setJob(demoJob);
        } else if (err instanceof ApiError) {
          setError(err.message);
          setErrorStatus(err.status);
          setJob(null);
        } else {
          setError("Unable to load job details. Make sure the backend server is running.");
          setJob(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadJob();
    return () => {
      active = false;
    };
  }, [jobId, reloadTick]);

  const canManage =
    user?.role === "ADMIN" ||
    (user?.role === "HR" && job && user.companyId === job.companyId);

  return (
    <div className="space-y-6">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-[#05d686]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Job Board</span>
      </Link>

      {loading && <LoadingSpinner size="lg" label="Loading job details..." fullHeight />}

      {!loading && error && (
        errorStatus === 404 || errorStatus === 400 ? (
          <EmptyState
            icon={<Briefcase className="h-6 w-6" aria-hidden="true" />}
            title={errorStatus === 400 ? "Invalid job link" : "Job not found"}
            description={
              errorStatus === 400
                ? "The job URL doesn't appear to be valid."
                : "This position may have been removed or is no longer published."
            }
            action={
              <Link
                href="/jobs"
                className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-5 py-2.5 text-sm font-semibold text-[#0d1410] transition-colors"
              >
                Explore Open Jobs
              </Link>
            }
          />
        ) : (
          <ErrorBanner
            title={errorStatus === 403 ? "Access restricted" : "Could not load job"}
            message={error}
            onRetry={errorStatus === 403 ? undefined : () => setReloadTick((n) => n + 1)}
          />
        )
      )}

      {!loading && !error && job && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main job content */}
          <article className="lg:col-span-8 rounded-[26px] bg-[#181a20] border border-white/8 p-6 sm:p-9 shadow-[0_12px_45px_rgba(0,0,0,0.45)] space-y-7">
            <header className="space-y-4 border-b border-white/7 pb-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge status={job.status} size="md" />
                <StatusBadge
                  status="info"
                  label={EMPLOYMENT_TYPE_LABELS[job.employmentType]}
                  variant="info"
                  dot={false}
                  size="md"
                />
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {job.title}
              </h1>

              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-[#05d686]" aria-hidden="true" />
                  {job.companyName}
                </span>
                {job.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    {job.location}
                  </span>
                )}
                {job.department && (
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    {job.department}
                  </span>
                )}
              </div>
            </header>

            <section className="space-y-3">
              <h2 className="text-base font-bold text-white">Role Description</h2>
              <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                {job.description}
              </div>
            </section>

            {job.requirements.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-base font-bold text-white">
                  Requirements &amp; Qualifications
                </h2>
                <ul className="space-y-2.5">
                  {job.requirements.map((req) => (
                    <li
                      key={req}
                      className="flex items-start gap-2.5 text-sm text-slate-300"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#05d686]"
                        aria-hidden="true"
                      />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>

          {/* Right sidebar: summary & CTAs */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="rounded-2xl bg-[#181a20] border border-white/8 p-6 space-y-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Position Details
              </h2>

              <dl className="space-y-3.5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="inline-flex items-center gap-1.5 text-slate-400">
                    <DollarSign className="h-4 w-4 text-[#05d686]" aria-hidden="true" />
                    Compensation
                  </dt>
                  <dd className="font-semibold text-white text-right">
                    {formatSalaryRange(job.salaryMin, job.salaryMax, job.currency)}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <dt className="inline-flex items-center gap-1.5 text-slate-400">
                    <Calendar className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    Published
                  </dt>
                  <dd className="text-slate-200 text-right">
                    {formatJobDate(job.publishedAt ?? job.createdAt)}
                  </dd>
                </div>

                {job.closedAt && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-400">Closed</dt>
                    <dd className="text-amber-300 text-right">
                      {formatJobDate(job.closedAt)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="pt-3 border-t border-white/7 space-y-3">
                {job.status === "published" ? (
                  user?.role === "CANDIDATE" ? (
                    <button
                      type="button"
                      onClick={() => setApplyOpen(true)}
                      className="w-full inline-flex items-center justify-center rounded-xl bg-[#05d686] hover:bg-[#04be77] px-5 py-3 text-sm font-bold text-[#0d1410] transition-all shadow-[0_0_20px_rgba(5,214,134,0.2)] cursor-pointer"
                    >
                      Apply Now
                    </button>
                  ) : !user ? (
                    <Link
                      href="/login"
                      className="w-full inline-flex items-center justify-center rounded-xl bg-[#05d686] hover:bg-[#04be77] px-5 py-3 text-sm font-bold text-[#0d1410] transition-all shadow-[0_0_20px_rgba(5,214,134,0.2)]"
                    >
                      Sign In to Apply
                    </Link>
                  ) : (
                    <div className="rounded-xl bg-[#1c1f26] border border-white/7 px-4 py-3 text-xs text-slate-400">
                      Signed in as <strong className="text-slate-200">{user.role}</strong>.
                      Candidate accounts can apply to published jobs.
                    </div>
                  )
                ) : (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-4 py-3 text-xs text-amber-200">
                    This role is currently <strong>{job.status}</strong> and is not
                    accepting new applications.
                  </div>
                )}

                <Link
                  href={`/?jobId=${encodeURIComponent(job.id)}`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1c1f26] hover:border-[#05d686]/40 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 transition-colors"
                >
                  <Sparkles className="h-4 w-4 text-[#05d686]" aria-hidden="true" />
                  <span>Check Resume Fit</span>
                </Link>

                {canManage && (
                  <Link
                    href="/dashboard/jobs"
                    className="w-full inline-flex items-center justify-center rounded-xl border border-[#05d686]/25 bg-[#05d686]/10 hover:bg-[#05d686]/20 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#05d686] transition-colors"
                  >
                    Manage in HR Dashboard
                  </Link>
                )}
              </div>

              {!user && job.status === "published" && (
                <p className="text-xs text-center text-slate-400">
                  New here?{" "}
                  <Link
                    href="/signup"
                    className="text-[#05d686] font-semibold hover:underline"
                  >
                    Create a Candidate Account
                  </Link>
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
      {applyOpen && job && (
        <ApplyJobModal
          jobId={job.id}
          jobTitle={job.title}
          companyName={job.companyName}
          onClose={() => setApplyOpen(false)}
        />
      )}
    </div>
  );
}
