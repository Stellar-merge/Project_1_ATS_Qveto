"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  EMPLOYMENT_TYPE_LABELS,
  EMPLOYMENT_TYPE_OPTIONS,
  formatJobDate,
  formatSalaryRange,
  getNextJobStatuses,
  getStatusActionLabel,
  JOB_STATUS_OPTIONS,
  listJobs,
  updateJobStatus,
  type EmploymentType,
  type Job,
  type JobPagination,
  type JobStatus,
} from "@/lib/jobs";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
} from "@/components/ui";
import { DEMO_JOBS } from "@/lib/demoData";
import JobFormModal, {
  type KnownCompanyOption,
} from "@/components/jobs/JobFormModal";

const PAGE_LIMIT = 10;

export default function ManageJobsClient() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<JobStatus | "">("");
  const [employmentType, setEmploymentType] = useState<EmploymentType | "">("");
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
  const [notice, setNotice] = useState<string | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: "create" | "edit";
    job: Job | null;
  }>({ open: false, mode: "create", job: null });

  const userRole = user?.role;

  useEffect(() => {
    let active = true;
    const fetchJobs = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await listJobs({
          scope: userRole === "HR" ? "manage" : undefined,
          search: appliedSearch,
          status: statusFilter,
          employmentType,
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
          const filtered = DEMO_JOBS.filter((j) => {
            if (statusFilter && j.status !== statusFilter) return false;
            if (employmentType && j.employmentType !== employmentType) return false;
            if (appliedSearch) {
              const q = appliedSearch.toLowerCase();
              if (!`${j.title} ${j.department ?? ""} ${j.location ?? ""}`.toLowerCase().includes(q)) {
                return false;
              }
            }
            return true;
          });
          setJobs(filtered);
          setPagination({
            page: 1,
            limit: PAGE_LIMIT,
            total: filtered.length,
            totalPages: filtered.length > 0 ? 1 : 0,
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
  }, [userRole, appliedSearch, statusFilter, employmentType, page, reloadTick]);

  const knownCompanies = useMemo<KnownCompanyOption[]>(() => {
    const map = new Map<string, string>();
    for (const job of jobs) {
      if (job.companyId && job.companyName && !map.has(job.companyId)) {
        map.set(job.companyId, job.companyName);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [jobs]);

  const statusCounts = useMemo(() => {
    const counts = { draft: 0, published: 0, closed: 0, archived: 0 };
    for (const job of jobs) {
      counts[job.status] += 1;
    }
    return counts;
  }, [jobs]);

  const handleStatusChange = async (job: Job, nextStatus: JobStatus) => {
    setBusyJobId(job.id);
    setError(null);
    setNotice(null);
    try {
      const { job: updated } = await updateJobStatus(job.id, nextStatus);
      setNotice(`"${updated.title}" moved to ${updated.status}.`);
      setReloadTick((n) => n + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to update job status.");
      }
    } finally {
      setBusyJobId(null);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const getStatusButtonStyle = (nextStatus: JobStatus) => {
    if (nextStatus === "published") {
      return "border-[#05d686]/30 bg-[#05d686]/10 text-[#05d686] hover:bg-[#05d686]/20";
    }
    if (nextStatus === "closed") {
      return "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20";
    }
    return "border-slate-500/30 bg-slate-500/10 text-slate-300 hover:bg-slate-500/20";
  };

  return (
    <div className="space-y-6">
      {/* Top summary & create button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">
            {isAdmin
              ? "Manage all job postings across every company."
              : "Manage job postings for your company."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#181a20] px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-200 hover:border-[#05d686]/40 hover:text-white"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span>Public Job Board</span>
          </Link>
          <button
            type="button"
            onClick={() =>
              setModalState({ open: true, mode: "create", job: null })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0d1410] shadow-[0_0_20px_rgba(5,214,134,0.2)] cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Job</span>
          </button>
        </div>
      </div>

      {/* KPI snapshot (current query) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-[#181a20] border border-white/7 p-4">
          <span className="text-xs font-medium text-slate-400">Total Matching</span>
          <p className="mt-1.5 text-2xl font-bold text-white">{pagination.total}</p>
        </div>
        <div className="rounded-2xl bg-[#181a20] border border-white/7 p-4">
          <span className="text-xs font-medium text-slate-400">Published (page)</span>
          <p className="mt-1.5 text-2xl font-bold text-[#05d686]">
            {statusCounts.published}
          </p>
        </div>
        <div className="rounded-2xl bg-[#181a20] border border-white/7 p-4">
          <span className="text-xs font-medium text-slate-400">Drafts (page)</span>
          <p className="mt-1.5 text-2xl font-bold text-slate-200">
            {statusCounts.draft}
          </p>
        </div>
        <div className="rounded-2xl bg-[#181a20] border border-white/7 p-4">
          <span className="text-xs font-medium text-slate-400">
            Closed / Archived (page)
          </span>
          <p className="mt-1.5 text-2xl font-bold text-amber-300">
            {statusCounts.closed + statusCounts.archived}
          </p>
        </div>
      </div>

      {/* Filters */}
      <form
        onSubmit={handleSearchSubmit}
        className="rounded-2xl bg-[#181a20] border border-white/7 p-4 grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <div className="relative md:col-span-5">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search jobs by title, department, or location..."
            aria-label="Search managed jobs"
            className="w-full rounded-xl bg-[#13151b] border border-white/8 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as JobStatus | "");
              setPage(1);
            }}
            aria-label="Filter by status"
            className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
          >
            <option value="">All statuses</option>
            {JOB_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={employmentType}
            onChange={(e) => {
              setEmploymentType(e.target.value as EmploymentType | "");
              setPage(1);
            }}
            aria-label="Filter by employment type"
            className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
          >
            <option value="">All types</option>
            {EMPLOYMENT_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-1">
          <button
            type="submit"
            className="w-full rounded-xl bg-[#1c1f26] border border-white/10 hover:border-[#05d686]/40 px-3 py-2 text-sm font-medium text-white cursor-pointer"
          >
            Go
          </button>
        </div>
      </form>

      {/* Feedback banners */}
      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#05d686]/30 bg-[#05d686]/10 px-4 py-3 text-sm text-[#05d686]"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-semibold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <ErrorBanner
          title="Job management error"
          message={error}
          onRetry={() => setReloadTick((n) => n + 1)}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Loading / Empty / Table */}
      {loading ? (
        <LoadingSpinner size="lg" label="Loading jobs..." centered />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" aria-hidden="true" />}
          title="No jobs found"
          description={
            appliedSearch || statusFilter || employmentType
              ? "No job postings match the current filters."
              : "Create your first job posting as a draft or publish it directly to the job board."
          }
          action={
            <button
              type="button"
              onClick={() =>
                setModalState({ open: true, mode: "create", job: null })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0d1410] cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Job</span>
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl bg-[#181a20] border border-white/8">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/7 bg-[#1c1f26]/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3.5">Job</th>
                  <th className="px-4 py-3.5">Type &amp; Pay</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Updated</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-sm">
                {jobs.map((job) => {
                  const nextStatuses = getNextJobStatuses(job.status);
                  const isBusy = busyJobId === job.id;
                  return (
                    <tr
                      key={job.id}
                      className="transition-colors hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="min-w-[200px]">
                          <Link
                            href={`/jobs/${job.id}`}
                            className="font-semibold text-white hover:text-[#05d686] transition-colors"
                          >
                            {job.title}
                          </Link>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {job.companyName}
                            {job.department ? ` · ${job.department}` : ""}
                            {job.location ? ` · ${job.location}` : ""}
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top whitespace-nowrap">
                        <p className="text-xs font-medium text-slate-200">
                          {EMPLOYMENT_TYPE_LABELS[job.employmentType]}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {formatSalaryRange(
                            job.salaryMin,
                            job.salaryMax,
                            job.currency
                          )}
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top whitespace-nowrap">
                        <StatusBadge status={job.status} />
                      </td>

                      <td className="px-4 py-4 align-top whitespace-nowrap text-xs text-slate-400">
                        {formatJobDate(job.updatedAt)}
                      </td>

                      <td className="px-5 py-4 align-top">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setModalState({ open: true, mode: "edit", job })
                            }
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1c1f26] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white disabled:opacity-50 cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>

                          {nextStatuses.map((nextStatus) => (
                            <button
                              key={nextStatus}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(job, nextStatus)}
                              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer ${getStatusButtonStyle(
                                nextStatus
                              )}`}
                            >
                              {isBusy
                                ? "..."
                                : getStatusActionLabel(job.status, nextStatus)}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between gap-4 border-t border-white/7 px-5 py-3.5 text-xs text-slate-400">
              <span>
                Page <strong className="text-white">{pagination.page}</strong> of{" "}
                <strong className="text-white">{pagination.totalPages}</strong> (
                {pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1c1f26] px-3 py-1.5 text-slate-200 hover:border-[#05d686]/40 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                  disabled={page >= pagination.totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1c1f26] px-3 py-1.5 text-slate-200 hover:border-[#05d686]/40 disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {modalState.open && (
        <JobFormModal
          mode={modalState.mode}
          initialJob={modalState.job}
          isAdmin={isAdmin}
          defaultCompanyId={user?.companyId}
          knownCompanies={knownCompanies}
          onClose={() =>
            setModalState({ open: false, mode: "create", job: null })
          }
          onSaved={(savedJob) => {
            setModalState({ open: false, mode: "create", job: null });
            setNotice(
              modalState.mode === "create"
                ? `Created "${savedJob.title}" (${savedJob.status}).`
                : `Updated "${savedJob.title}".`
            );
            setReloadTick((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
