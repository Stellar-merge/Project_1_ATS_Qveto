"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  EMPLOYMENT_TYPE_LABELS,
  EMPLOYMENT_TYPE_OPTIONS,
  formatJobDate,
  formatSalaryRange,
  listJobs,
  type EmploymentType,
  type Job,
  type JobPagination,
} from "@/lib/jobs";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
} from "@/components/ui";
import { DEMO_JOBS } from "@/lib/demoData";

const PAGE_LIMIT = 9;

export default function JobsBoardClient() {
  const { user } = useAuth();

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [employmentType, setEmploymentType] = useState<EmploymentType | "">("");
  const [locationInput, setLocationInput] = useState("");
  const [appliedLocation, setAppliedLocation] = useState("");
  const [departmentInput, setDepartmentInput] = useState("");
  const [appliedDepartment, setAppliedDepartment] = useState("");
  const [page, setPage] = useState(1);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [pagination, setPagination] = useState<JobPagination>({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchJobs = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await listJobs({
          status: "published",
          search: appliedSearch,
          employmentType,
          location: appliedLocation,
          department: appliedDepartment,
          page,
          limit: PAGE_LIMIT,
        });
        if (!active) return;
        setJobs(data.jobs);
        setPagination(data.pagination);
      } catch (err) {
        if (!active) return;
        if (
          !(err instanceof ApiError) ||
          err.status === 401 ||
          err.status === 404
        ) {
          const published = DEMO_JOBS.filter((j) => {
            if (j.status !== "published") return false;
            if (employmentType && j.employmentType !== employmentType) return false;
            if (appliedLocation && !(j.location ?? "").toLowerCase().includes(appliedLocation.toLowerCase())) return false;
            if (appliedDepartment && !(j.department ?? "").toLowerCase().includes(appliedDepartment.toLowerCase())) return false;
            if (appliedSearch) {
              const q = appliedSearch.toLowerCase();
              if (!`${j.title} ${j.description} ${j.companyName}`.toLowerCase().includes(q)) return false;
            }
            return true;
          });
          setJobs(published);
          setPagination({
            page: 1,
            limit: PAGE_LIMIT,
            total: published.length,
            totalPages: published.length > 0 ? 1 : 0,
          });
        } else {
          setError(err.message);
          setJobs([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchJobs();
    return () => {
      active = false;
    };
  }, [appliedSearch, employmentType, appliedLocation, appliedDepartment, page, reloadTick]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
    setAppliedLocation(locationInput.trim());
    setAppliedDepartment(departmentInput.trim());
  };

  const hasActiveFilters = Boolean(
    appliedSearch || employmentType || appliedLocation || appliedDepartment
  );

  const clearFilters = () => {
    setSearchInput("");
    setAppliedSearch("");
    setEmploymentType("");
    setLocationInput("");
    setAppliedLocation("");
    setDepartmentInput("");
    setAppliedDepartment("");
    setPage(1);
  };

  const canManageJobs = user?.role === "HR" || user?.role === "ADMIN";

  return (
    <div className="space-y-7">
      {/* Header banner */}
      <section className="rounded-[26px] bg-[#181a20] border border-white/8 p-6 sm:p-9 shadow-[0_12px_45px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-[#05d686]/10 text-[#05d686] border border-[#05d686]/25 mb-3">
              Open Positions
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Browse Published Jobs
            </h1>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">
              Explore live opportunities from hiring teams using ATS Qveto. Compare
              your resume against any role before applying.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="rounded-xl border border-white/10 bg-[#1c1f26] px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-200 transition-colors hover:border-[#05d686]/40 hover:text-white"
            >
              ATS Resume Checker
            </Link>
            {canManageJobs && (
              <Link
                href="/dashboard/jobs"
                className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0d1410] transition-all shadow-[0_0_20px_rgba(5,214,134,0.2)]"
              >
                Manage Jobs
              </Link>
            )}
          </div>
        </div>

        {/* Search & filter bar */}
        <form onSubmit={handleApplyFilters} className="mt-7 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="relative md:col-span-5">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, company, or keywords..."
                aria-label="Search jobs"
                className="w-full rounded-xl bg-[#13151b] border border-white/8 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686] transition-colors"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={employmentType}
                onChange={(e) => {
                  setEmploymentType(e.target.value as EmploymentType | "");
                  setPage(1);
                }}
                aria-label="Filter by employment type"
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686] transition-colors"
              >
                <option value="">All types</option>
                {EMPLOYMENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <input
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="Location"
                aria-label="Filter by location"
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686] transition-colors"
              />
            </div>

            <div className="md:col-span-2">
              <input
                type="text"
                value={departmentInput}
                onChange={(e) => setDepartmentInput(e.target.value)}
                placeholder="Department"
                aria-label="Filter by department"
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686] transition-colors"
              />
            </div>

            <div className="md:col-span-1">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2.5 text-sm font-semibold text-[#0d1410] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4 md:hidden" aria-hidden="true" />
                <span>Filter</span>
              </button>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Active filters:</span>
                {appliedSearch && (
                  <span className="rounded-full bg-[#1c1f26] border border-white/8 px-2.5 py-0.5 text-slate-200">
                    “{appliedSearch}”
                  </span>
                )}
                {employmentType && (
                  <span className="rounded-full bg-[#1c1f26] border border-white/8 px-2.5 py-0.5 text-slate-200">
                    {EMPLOYMENT_TYPE_LABELS[employmentType]}
                  </span>
                )}
                {appliedLocation && (
                  <span className="rounded-full bg-[#1c1f26] border border-white/8 px-2.5 py-0.5 text-slate-200">
                    {appliedLocation}
                  </span>
                )}
                {appliedDepartment && (
                  <span className="rounded-full bg-[#1c1f26] border border-white/8 px-2.5 py-0.5 text-slate-200">
                    {appliedDepartment}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-300 hover:text-rose-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Results meta */}
      {!loading && !error && (
        <div className="flex items-center justify-between text-xs sm:text-sm text-slate-400 px-1">
          <span>
            {pagination.total === 0
              ? "No published jobs found"
              : `Showing ${jobs.length} of ${pagination.total} published ${
                  pagination.total === 1 ? "job" : "jobs"
                }`}
          </span>
          {pagination.totalPages > 1 && (
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
          )}
        </div>
      )}

      {/* States */}
      {loading && <LoadingSpinner size="lg" label="Loading published jobs..." centered />}

      {!loading && error && (
        <ErrorBanner
          title="Could not load jobs"
          message={error}
          onRetry={() => setReloadTick((n) => n + 1)}
        />
      )}

      {!loading && !error && jobs.length === 0 && (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" aria-hidden="true" />}
          title={hasActiveFilters ? "No matching jobs found" : "No open positions right now"}
          description={
            hasActiveFilters
              ? "Try broadening your search keywords or clearing some filters."
              : "Check back soon — new published roles will appear here automatically."
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0d1410] transition-colors cursor-pointer"
              >
                Reset filters
              </button>
            ) : (
              <Link
                href="/"
                className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0d1410] transition-colors"
              >
                Check Resume Readiness
              </Link>
            )
          }
        />
      )}

      {/* Job Cards Grid */}
      {!loading && !error && jobs.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {jobs.map((job) => (
            <article
              key={job.id}
              className="group flex flex-col justify-between rounded-2xl bg-[#181a20] border border-white/8 p-5 sm:p-6 transition-all hover:border-[#05d686]/40 hover:shadow-[0_12px_35px_rgba(0,0,0,0.45)]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400 min-w-0">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-[#05d686]" aria-hidden="true" />
                    <span className="truncate">{job.companyName}</span>
                  </div>
                  <StatusBadge
                    status="published"
                    label={EMPLOYMENT_TYPE_LABELS[job.employmentType]}
                    variant="info"
                    dot={false}
                  />
                </div>

                <h2 className="mt-3 text-lg font-bold text-white leading-snug group-hover:text-[#05d686] transition-colors">
                  <Link href={`/jobs/${job.id}`} className="focus:outline-none">
                    {job.title}
                  </Link>
                </h2>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-400">
                  {job.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      {job.location}
                    </span>
                  )}
                  {job.department && (
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      {job.department}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs sm:text-[13px] text-slate-400 leading-relaxed line-clamp-3">
                  {job.description}
                </p>

                {job.requirements.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {job.requirements.slice(0, 3).map((req) => (
                      <span
                        key={req}
                        className="rounded-md bg-[#1c1f26] border border-white/7 px-2 py-0.5 text-[11px] text-slate-300"
                      >
                        {req}
                      </span>
                    ))}
                    {job.requirements.length > 3 && (
                      <span className="rounded-md bg-[#13151b] px-2 py-0.5 text-[11px] text-slate-400">
                        +{job.requirements.length - 3} more
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-white/7 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-200 truncate">
                    {formatSalaryRange(job.salaryMin, job.salaryMax, job.currency)}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar className="h-3 w-3" aria-hidden="true" />
                    {formatJobDate(job.publishedAt ?? job.createdAt)}
                  </p>
                </div>

                <Link
                  href={`/jobs/${job.id}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#05d686]/12 border border-[#05d686]/25 px-3 py-1.5 text-xs font-semibold text-[#05d686] transition-colors hover:bg-[#05d686] hover:text-[#0d1410]"
                >
                  <span>View</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && !error && pagination.totalPages > 1 && (
        <nav
          aria-label="Job listings pagination"
          className="flex items-center justify-center gap-3 pt-2"
        >
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#181a20] px-4 py-2 text-xs sm:text-sm font-medium text-slate-200 transition-colors hover:border-[#05d686]/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>
          <span className="text-xs sm:text-sm text-slate-400 px-2">
            Page <strong className="text-white">{pagination.page}</strong> of{" "}
            <strong className="text-white">{pagination.totalPages}</strong>
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#181a20] px-4 py-2 text-xs sm:text-sm font-medium text-slate-200 transition-colors hover:border-[#05d686]/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
