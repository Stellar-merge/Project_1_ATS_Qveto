"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  History,
  Kanban,
  List,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  ALLOWED_STAGE_TRANSITIONS,
  getHrApplications,
  STAGE_ORDER,
  transitionApplicationStage,
  type ApplicationStage,
  type HrApplication,
} from "@/lib/applications";
import { downloadResume } from "@/lib/candidate";
import { formatJobDate, listJobs, type Job } from "@/lib/jobs";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
} from "@/components/ui";
import { DEMO_HR_APPLICATIONS, DEMO_JOBS } from "@/lib/demoData";

export default function HrPipelineClient() {
  const [applications, setApplications] = useState<HrApplication[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "board">("table");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedApp, setSelectedApp] = useState<HrApplication | null>(null);
  const [transitionNotes, setTransitionNotes] = useState("");
  const [transitioning, setTransitioning] = useState(false);
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [downloadingResume, setDownloadingResume] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const loadJobs = async () => {
      try {
        const res = await listJobs({ scope: "manage", limit: 50 });
        if (active) setJobs(res.jobs);
      } catch {
        if (active) setJobs(DEMO_JOBS);
      }
    };
    void loadJobs();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await getHrApplications({
          search: debouncedSearch,
          jobId: jobFilter,
          stage: stageFilter,
          page,
          limit: viewMode === "board" ? 50 : 10,
        });
        if (!active) return;
        setApplications(res.applications);
        setTotalPages(res.pagination.totalPages);
        setTotalCount(res.pagination.total);
      } catch (err) {
        if (!active) return;
        if (
          !(err instanceof ApiError) ||
          err.status === 401 ||
          err.status === 404
        ) {
          const query = debouncedSearch.trim().toLowerCase();
          const filtered = DEMO_HR_APPLICATIONS.filter((app) => {
            if (jobFilter && app.jobId !== jobFilter) return false;
            if (stageFilter && app.stage !== stageFilter) return false;
            if (query) {
              const haystack = `${app.candidateName} ${app.candidateEmail} ${app.jobTitle} ${app.candidateHeadline} ${app.candidateSkills.join(" ")}`.toLowerCase();
              if (!haystack.includes(query)) return false;
            }
            return true;
          });
          setApplications(filtered);
          setTotalPages(1);
          setTotalCount(filtered.length);
        } else {
          setError(err.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [debouncedSearch, jobFilter, stageFilter, page, viewMode, reloadTick]);

  const handleOpenDetail = (app: HrApplication) => {
    setSelectedApp(app);
    setTransitionNotes("");
    setTransitionError(null);
  };

  const handleAdvanceStage = async (nextStage: ApplicationStage) => {
    if (!selectedApp) return;
    setTransitioning(true);
    setTransitionError(null);
    try {
      const res = await transitionApplicationStage(selectedApp.id, {
        stage: nextStage,
        notes: transitionNotes.trim() || null,
      });
      setSelectedApp(res.application);
      setApplications((prev) =>
        prev.map((a) => (a.id === res.application.id ? res.application : a))
      );
      setTransitionNotes("");
    } catch (err) {
      if (
        !(err instanceof ApiError) ||
        err.status === 401 ||
        err.status === 404
      ) {
        const updated: HrApplication = {
          ...selectedApp,
          stage: nextStage,
          updatedAt: new Date().toISOString(),
          stageHistory: [
            ...selectedApp.stageHistory,
            {
              id: `demo-${selectedApp.id}-${selectedApp.stageHistory.length + 1}`,
              applicationId: selectedApp.id,
              changedBy: "demo-hr",
              changedByName: "HR Demo",
              changedByRole: "HR",
              fromStage: selectedApp.stage,
              toStage: nextStage,
              notes: transitionNotes.trim() || null,
              createdAt: new Date().toISOString(),
            },
          ],
        };
        setSelectedApp(updated);
        setApplications((prev) =>
          prev.map((a) => (a.id === updated.id ? updated : a))
        );
        setTransitionNotes("");
      } else {
        setTransitionError(err.message);
      }
    } finally {
      setTransitioning(false);
    }
  };

  const handleDownloadResume = async (app: HrApplication) => {
    if (!app.resumeId) return;
    setDownloadingResume(true);
    setTransitionError(null);
    try {
      await downloadResume(
        app.resumeId,
        app.resumeFilename ?? "candidate-resume"
      );
    } catch (err) {
      setTransitionError(
        err instanceof ApiError ? err.message : "Failed to download resume."
      );
    } finally {
      setDownloadingResume(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            HR Pipeline &amp; Audit Trail
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Review candidates, advance stages, and inspect full transition history.
          </p>
        </div>

        <div className="inline-flex items-center rounded-xl bg-[#181a20] border border-white/8 p-1 self-start">
          <button
            type="button"
            onClick={() => {
              setViewMode("table");
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "table"
                ? "bg-[#05d686] text-[#0d1410]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode("board");
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "board"
                ? "bg-[#05d686] text-[#0d1410]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Board
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#181a20] border border-white/8 rounded-2xl p-4">
        <div className="sm:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidate, email, skills, or job..."
            className="w-full rounded-xl bg-[#13151b] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={jobFilter}
            onChange={(e) => {
              setJobFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by job"
            className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
          >
            <option value="">All Jobs</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            value={stageFilter}
            onChange={(e) => {
              setStageFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by stage"
            className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
          >
            <option value="">All Stages</option>
            {STAGE_ORDER.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}
      {loading && <LoadingSpinner size="lg" label="Loading pipeline..." fullHeight />}

      {!loading && error && (
        <ErrorBanner
          title="Could not load pipeline"
          message={error}
          onRetry={() => setReloadTick((n) => n + 1)}
        />
      )}

      {!loading && !error && applications.length === 0 && (
        <EmptyState
          icon={<Kanban className="w-6 h-6" />}
          title="No matching applications"
          description="Try clearing your search or stage filters, or wait for candidates to apply to published jobs."
        />
      )}

      {!loading && !error && applications.length > 0 && viewMode === "table" && (
        <div className="bg-[#181a20] border border-white/8 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/7 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-5">Candidate</th>
                  <th className="py-3.5 px-4">Job</th>
                  <th className="py-3.5 px-4">Stage</th>
                  <th className="py-3.5 px-4">Resume</th>
                  <th className="py-3.5 px-4">Applied</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-sm">
                {applications.map((app) => (
                  <tr
                    key={app.id}
                    onClick={() => handleOpenDetail(app)}
                    className="hover:bg-white/2 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-white">
                        {app.candidateName}
                      </p>
                      <p className="text-xs text-slate-400">
                        {app.candidateEmail}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-slate-200 font-medium">{app.jobTitle}</p>
                      <p className="text-xs text-slate-500">{app.companyName}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={app.stage} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300">
                      {app.resumeFilename ? (
                        <span className="inline-flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[#05d686]" />
                          <span className="truncate max-w-35">
                            {app.resumeFilename}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-500">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-400">
                      {formatJobDate(app.appliedAt)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenDetail(app);
                        }}
                        className="rounded-lg border border-white/10 bg-[#1c1f26] hover:border-[#05d686]/40 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-[#05d686] cursor-pointer"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/7 text-xs text-slate-400">
              <span>
                Page {page} of {totalPages} ({totalCount} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && !error && applications.length > 0 && viewMode === "board" && (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {STAGE_ORDER.map((stageName) => {
            const colApps = applications.filter((a) => a.stage === stageName);
            return (
              <div
                key={stageName}
                className="rounded-2xl bg-[#181a20] border border-white/8 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <StatusBadge status={stageName} />
                  <span className="text-xs font-semibold text-slate-400">
                    {colApps.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colApps.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6">
                      Empty
                    </p>
                  ) : (
                    colApps.map((app) => (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => handleOpenDetail(app)}
                        className="w-full text-left rounded-xl bg-[#1c1f26] border border-white/7 hover:border-[#05d686]/40 p-3 space-y-1.5 transition-colors cursor-pointer"
                      >
                        <p className="text-sm font-semibold text-white truncate">
                          {app.candidateName}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {app.jobTitle}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatJobDate(app.appliedAt)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Application Detail & Audit Trail Drawer */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl bg-[#181a20] border-l border-white/10 h-full overflow-y-auto p-6 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/7 pb-4">
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <h2 className="text-xl font-bold text-white">
                    {selectedApp.candidateName}
                  </h2>
                  <StatusBadge status={selectedApp.stage} />
                </div>
                <p className="text-xs text-slate-400">
                  {selectedApp.candidateEmail} · Applied for{" "}
                  <strong className="text-slate-200">
                    {selectedApp.jobTitle}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                aria-label="Close detail drawer"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {transitionError && <ErrorBanner message={transitionError} />}

            {/* Candidate Summary */}
            <div className="rounded-2xl bg-[#1c1f26] border border-white/7 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <UserRound className="w-3.5 h-3.5 text-[#05d686]" />
                Candidate Snapshot
              </div>
              <p className="text-sm text-slate-200">
                {selectedApp.candidateHeadline || "No headline provided"}
              </p>
              <p className="text-xs text-slate-400">
                {selectedApp.candidateYearsExperience} yrs experience
                {selectedApp.candidateLocation
                  ? ` · ${selectedApp.candidateLocation}`
                  : ""}
              </p>
              {selectedApp.candidateSkills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedApp.candidateSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-[#13151b] border border-white/8 px-2 py-0.5 text-[11px] text-slate-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
              {selectedApp.coverNote && (
                <div className="pt-2 border-t border-white/6">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Cover Note
                  </p>
                  <p className="text-xs text-slate-300 whitespace-pre-line">
                    {selectedApp.coverNote}
                  </p>
                </div>
              )}
            </div>

            {/* Resume Download */}
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#1c1f26] border border-white/7 p-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-[#05d686] shrink-0" />
                <span className="text-sm text-white truncate">
                  {selectedApp.resumeFilename ?? "No resume attached"}
                </span>
              </div>
              {selectedApp.resumeId && (
                <button
                  type="button"
                  disabled={downloadingResume}
                  onClick={() => void handleDownloadResume(selectedApp)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#13151b] hover:border-[#05d686]/40 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-[#05d686] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingResume ? "Downloading..." : "Download"}
                </button>
              )}
            </div>

            {/* Stage Transition Controls */}
            <div className="rounded-2xl bg-[#1c1f26] border border-white/7 p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Advance Pipeline Stage
              </h3>
              {(ALLOWED_STAGE_TRANSITIONS[selectedApp.stage] ?? []).length ===
              0 ? (
                <p className="text-xs text-slate-400">
                  This application has reached the terminal{" "}
                  <strong className="text-[#05d686]">Offered</strong> stage.
                </p>
              ) : (
                <>
                  <textarea
                    rows={2}
                    value={transitionNotes}
                    onChange={(e) => setTransitionNotes(e.target.value)}
                    placeholder="Optional transition notes for the audit log..."
                    className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
                  />
                  <div className="flex flex-wrap gap-2">
                    {ALLOWED_STAGE_TRANSITIONS[selectedApp.stage].map(
                      (nextStage) => (
                        <button
                          key={nextStage}
                          type="button"
                          disabled={transitioning}
                          onClick={() => void handleAdvanceStage(nextStage)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs font-bold text-[#0d1410] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <span>
                            {transitioning
                              ? "Updating..."
                              : `Move to ${nextStage}`}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Audit Trail */}
            <div className="rounded-2xl bg-[#1c1f26] border border-white/7 p-4 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <History className="w-3.5 h-3.5 text-[#05d686]" />
                Stage Audit Trail
              </div>

              {selectedApp.stageHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No transition history yet.</p>
              ) : (
                <ol className="space-y-3 border-l border-white/10 pl-4 ml-1.5">
                  {selectedApp.stageHistory.map((item) => (
                    <li key={item.id} className="relative space-y-1">
                      <span className="absolute -left-5.25 top-1.5 w-2.5 h-2.5 rounded-full bg-[#05d686]" />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-white">
                          {item.fromStage
                            ? `${item.fromStage} → ${item.toStage}`
                            : `Submitted (${item.toStage})`}
                        </p>
                        <span className="text-[11px] text-slate-500">
                          {formatJobDate(item.createdAt)}
                        </span>
                      </div>
                      {item.changedByName && (
                        <p className="text-[11px] text-slate-400">
                          By {item.changedByName}
                          {item.changedByRole ? ` (${item.changedByRole})` : ""}
                        </p>
                      )}
                      {item.notes && (
                        <p className="text-xs text-slate-300 bg-[#13151b] rounded-lg px-2.5 py-1.5">
                          {item.notes}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
