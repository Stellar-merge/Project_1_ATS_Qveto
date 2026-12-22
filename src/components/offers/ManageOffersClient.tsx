"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileSignature,
  Plus,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  computeOnboardingProgress,
  formatCompensation,
  formatOfferDate,
  getTemplateLabel,
  isTaskOverdue,
  listOffers,
  listOnboardingTasks,
  OFFER_STATUS_OPTIONS,
  ONBOARDING_STATUS_OPTIONS,
  updateOfferStatus,
  updateOnboardingTask,
  type OfferRecord,
  type OfferStatus,
  type OnboardingTask,
  type OnboardingTaskStatus,
} from "@/lib/offers";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
} from "@/components/ui";
import OfferFormModal from "@/components/offers/OfferFormModal";
import OfferDetailModal from "@/components/offers/OfferDetailModal";

export default function ManageOffersClient() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [activeTab, setActiveTab] = useState<"offers" | "onboarding">("offers");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<OfferStatus | "">("");
  const [taskStatusFilter, setTaskStatusFilter] = useState<
    OnboardingTaskStatus | ""
  >("");

  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [tasks, setTasks] = useState<OnboardingTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const triggerReload = () => setReloadTick((n) => n + 1);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [offersRes, tasksRes] = await Promise.all([
          listOffers({ scope: isAdmin ? undefined : "manage" }),
          listOnboardingTasks({ scope: isAdmin ? undefined : "manage" }),
        ]);
        if (!active) return;
        setOffers(offersRes.offers ?? []);
        setTasks(tasksRes.tasks ?? []);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError) {
          setError(
            err.status === 404
              ? "Offers & Onboarding API endpoints (/api/offers, /api/onboarding) are not yet available on the backend (Task 3.3 backend pending)."
              : err.message
          );
        } else {
          setError(
            "Unable to reach the offers API. Make sure the backend server is running."
          );
        }
        setOffers([]);
        setTasks([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchData();
    return () => {
      active = false;
    };
  }, [isAdmin, reloadTick]);

  const tasksByOfferId = useMemo(() => {
    const map = new Map<string, OnboardingTask[]>();
    for (const task of tasks) {
      const list = map.get(task.offerId) ?? [];
      list.push(task);
      map.set(task.offerId, list);
    }
    return map;
  }, [tasks]);

  const filteredOffers = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return offers.filter((offer) => {
      if (statusFilter && offer.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (offer.candidateName ?? "").toLowerCase().includes(q) ||
        (offer.candidateEmail ?? "").toLowerCase().includes(q) ||
        (offer.jobTitle ?? "").toLowerCase().includes(q) ||
        (offer.companyName ?? "").toLowerCase().includes(q) ||
        offer.applicationId.toLowerCase().includes(q)
      );
    });
  }, [offers, searchInput, statusFilter]);

  const filteredTasks = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return tasks.filter((task) => {
      if (taskStatusFilter && task.status !== taskStatusFilter) return false;
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        (task.description ?? "").toLowerCase().includes(q) ||
        (task.candidateName ?? "").toLowerCase().includes(q) ||
        (task.jobTitle ?? "").toLowerCase().includes(q)
      );
    });
  }, [tasks, searchInput, taskStatusFilter]);

  const offerStats = useMemo(() => {
    const counts = { total: offers.length, draft: 0, issued: 0, accepted: 0, declined: 0 };
    for (const offer of offers) {
      counts[offer.status] += 1;
    }
    return counts;
  }, [offers]);

  const onboardingStats = useMemo(
    () => computeOnboardingProgress(tasks),
    [tasks]
  );

  const selectedOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) ?? null,
    [offers, selectedOfferId]
  );

  const handleIssueOffer = async (offer: OfferRecord) => {
    setBusyId(offer.id);
    setError(null);
    setNotice(null);
    try {
      const { offer: updated } = await updateOfferStatus(offer.id, "issued");
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setNotice(
        `Offer for ${updated.candidateName || updated.jobTitle || "candidate"} has been issued.`
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to issue offer."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleTaskStatusUpdate = async (
    task: OnboardingTask,
    status: OnboardingTaskStatus
  ) => {
    setBusyId(task.id);
    setError(null);
    try {
      const { task: updated } = await updateOnboardingTask(task.id, { status });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to update onboarding task."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-400">
          {isAdmin
            ? "Draft, issue, and audit offer letters and onboarding checklists across all companies."
            : "Draft offer letters from templates, issue offers to selected candidates, and track onboarding tasks."}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={triggerReload}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#181a20] px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-200 hover:border-[#05d686]/40 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0d1410] shadow-[0_0_20px_rgba(5,214,134,0.2)] cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Draft Offer</span>
          </button>
        </div>
      </div>

      {/* KPI snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-[#181a20] border border-white/7 p-4">
          <span className="text-xs font-medium text-slate-400">Total Offers</span>
          <p className="mt-1.5 text-2xl font-bold text-white">{offerStats.total}</p>
        </div>
        <div className="rounded-2xl bg-[#181a20] border border-white/7 p-4">
          <span className="text-xs font-medium text-slate-400">Drafts</span>
          <p className="mt-1.5 text-2xl font-bold text-slate-200">
            {offerStats.draft}
          </p>
        </div>
        <div className="rounded-2xl bg-[#181a20] border border-white/7 p-4">
          <span className="text-xs font-medium text-slate-400">Issued</span>
          <p className="mt-1.5 text-2xl font-bold text-sky-300">
            {offerStats.issued}
          </p>
        </div>
        <div className="rounded-2xl bg-[#181a20] border border-white/7 p-4">
          <span className="text-xs font-medium text-slate-400">Accepted</span>
          <p className="mt-1.5 text-2xl font-bold text-[#05d686]">
            {offerStats.accepted}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-[#181a20] border border-white/7 p-4">
          <span className="text-xs font-medium text-slate-400">
            Onboarding Done
          </span>
          <p className="mt-1.5 text-2xl font-bold text-emerald-300">
            {onboardingStats.completed}/{onboardingStats.total}
            <span className="ml-1.5 text-xs font-medium text-slate-400">
              ({onboardingStats.percent}%)
            </span>
          </p>
        </div>
      </div>

      {/* Tabs + Filters */}
      <div className="rounded-2xl bg-[#181a20] border border-white/7 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/8 bg-[#13151b] p-1 self-start">
          <button
            type="button"
            onClick={() => setActiveTab("offers")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === "offers"
                ? "bg-[#05d686]/15 text-[#05d686]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <FileSignature className="h-4 w-4" aria-hidden="true" />
            <span>Offer Letters ({offers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("onboarding")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === "onboarding"
                ? "bg-[#05d686]/15 text-[#05d686]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>Onboarding Tracker ({tasks.length})</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 flex-1 lg:max-w-xl">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                activeTab === "offers"
                  ? "Search by candidate, job, or application ID..."
                  : "Search tasks, candidates, or roles..."
              }
              aria-label="Search offers or onboarding tasks"
              className="w-full rounded-xl bg-[#13151b] border border-white/8 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
            />
          </div>

          {activeTab === "offers" ? (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as OfferStatus | "")}
              aria-label="Filter offers by status"
              className="rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
            >
              <option value="">All statuses</option>
              {OFFER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={taskStatusFilter}
              onChange={(e) =>
                setTaskStatusFilter(e.target.value as OnboardingTaskStatus | "")
              }
              aria-label="Filter tasks by status"
              className="rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
            >
              <option value="">All task statuses</option>
              {ONBOARDING_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Notices & Errors */}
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
          title="Could not load offers & onboarding data"
          message={error}
          onRetry={triggerReload}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Main content */}
      {loading ? (
        <LoadingSpinner size="lg" label="Loading offers and onboarding tasks..." centered />
      ) : activeTab === "offers" ? (
        filteredOffers.length === 0 ? (
          <EmptyState
            icon={<FileSignature className="h-6 w-6" aria-hidden="true" />}
            title="No offer letters found"
            description={
              searchInput || statusFilter
                ? "No offer records match your current filters."
                : "Draft your first offer letter from a template to start managing approvals and onboarding."
            }
            action={
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0d1410] cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Draft Offer</span>
              </button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-2xl bg-[#181a20] border border-white/8">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/7 bg-[#1c1f26]/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-5 py-3.5">Candidate &amp; Role</th>
                    <th className="px-4 py-3.5">Compensation</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Start / Expires</th>
                    <th className="px-4 py-3.5">Onboarding</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-sm">
                  {filteredOffers.map((offer) => {
                    const offerTasks = tasksByOfferId.get(offer.id) ?? [];
                    const prog = computeOnboardingProgress(offerTasks);
                    const isBusy = busyId === offer.id;
                    return (
                      <tr
                        key={offer.id}
                        className="transition-colors hover:bg-white/[0.02]"
                      >
                        <td className="px-5 py-4 align-top">
                          <div className="min-w-[200px]">
                            <p className="font-semibold text-white">
                              {offer.candidateName || "Candidate"}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {offer.jobTitle || `App ${offer.applicationId.slice(0, 8)}…`}
                              {offer.companyName ? ` · ${offer.companyName}` : ""}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {getTemplateLabel(offer.templateName)}
                            </p>
                          </div>
                        </td>

                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <p className="font-semibold text-[#05d686]">
                            {formatCompensation(offer.salaryAmount, offer.currency)}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {offer.currency.toUpperCase()}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <StatusBadge status={offer.status} />
                          {offer.respondedAt && (
                            <p className="text-[11px] text-slate-500 mt-1">
                              {formatOfferDate(offer.respondedAt)}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-4 align-top whitespace-nowrap text-xs text-slate-300">
                          <p>Start: {formatOfferDate(offer.startDate)}</p>
                          <p className="text-slate-500 mt-0.5">
                            Exp: {formatOfferDate(offer.expiresAt)}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <div className="w-32 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] text-slate-400">
                              <span>
                                {prog.completed}/{prog.total} done
                              </span>
                              <span>{prog.percent}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#13151b]">
                              <div
                                className="h-full rounded-full bg-[#05d686] transition-all"
                                style={{ width: `${prog.percent}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 align-top">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedOfferId(offer.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1c1f26] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>View</span>
                            </button>

                            {offer.status === "draft" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleIssueOffer(offer)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#05d686]/35 bg-[#05d686]/12 px-2.5 py-1.5 text-xs font-semibold text-[#05d686] hover:bg-[#05d686]/20 disabled:opacity-50 cursor-pointer"
                              >
                                <Send className="h-3 w-3" aria-hidden="true" />
                                <span>{isBusy ? "..." : "Issue"}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
          title="No onboarding tasks found"
          description={
            searchInput || taskStatusFilter
              ? "No tasks match your current filters."
              : "Open any offer letter to add custom or starter onboarding checklist items."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl bg-[#181a20] border border-white/8">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/7 bg-[#1c1f26]/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3.5">Task</th>
                  <th className="px-4 py-3.5">Candidate / Role</th>
                  <th className="px-4 py-3.5">Due Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-sm">
                {filteredTasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <tr
                      key={task.id}
                      className="transition-colors hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-4 align-top">
                        <p
                          className={`font-medium ${
                            task.status === "completed"
                              ? "text-slate-400 line-through"
                              : "text-white"
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-slate-400 mt-0.5 max-w-md">
                            {task.description}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top whitespace-nowrap">
                        <p className="text-xs font-medium text-slate-200">
                          {task.candidateName || `Candidate ${task.candidateId.slice(0, 8)}…`}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {task.jobTitle || `Offer ${task.offerId.slice(0, 8)}…`}
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top whitespace-nowrap text-xs text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                          {formatOfferDate(task.dueDate)}
                        </span>
                        {overdue && (
                          <div className="mt-1">
                            <StatusBadge
                              status="overdue"
                              label="Overdue"
                              variant="danger"
                            />
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top whitespace-nowrap">
                        <StatusBadge status={task.status} />
                      </td>

                      <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <select
                            value={task.status}
                            disabled={busyId === task.id}
                            aria-label={`Change status for ${task.title}`}
                            onChange={(e) =>
                              handleTaskStatusUpdate(
                                task,
                                e.target.value as OnboardingTaskStatus
                              )
                            }
                            className="rounded-lg border border-white/10 bg-[#13151b] px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#05d686] disabled:opacity-50"
                          >
                            {ONBOARDING_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setSelectedOfferId(task.offerId)}
                            className="rounded-lg border border-white/10 bg-[#1c1f26] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-white/25 hover:text-white cursor-pointer"
                          >
                            Offer
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Offer Modal */}
      {showCreateModal && (
        <OfferFormModal
          onClose={() => setShowCreateModal(false)}
          onCreated={(offer, issuedImmediately) => {
            setShowCreateModal(false);
            setOffers((prev) => [offer, ...prev]);
            setNotice(
              issuedImmediately
                ? "Offer letter created and issued to the candidate."
                : "Offer letter saved as a draft."
            );
          }}
        />
      )}

      {/* Detail + Onboarding Modal */}
      {selectedOffer && (
        <OfferDetailModal
          offer={selectedOffer}
          tasks={tasksByOfferId.get(selectedOffer.id) ?? []}
          mode="hr"
          onClose={() => setSelectedOfferId(null)}
          onOfferUpdated={(updated) => {
            setOffers((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            );
            setNotice(`Offer status updated to "${updated.status}".`);
          }}
          onTasksChanged={triggerReload}
        />
      )}
    </div>
  );
}
