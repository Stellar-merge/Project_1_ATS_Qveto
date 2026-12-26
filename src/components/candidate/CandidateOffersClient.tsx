"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  FileSignature,
  Lock,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  computeOnboardingProgress,
  formatCompensation,
  formatOfferDate,
  isTaskOverdue,
  listOffers,
  listOnboardingTasks,
  ONBOARDING_STATUS_OPTIONS,
  updateOnboardingTask,
  type OfferRecord,
  type OnboardingTask,
  type OnboardingTaskStatus,
} from "@/lib/offers";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
} from "@/components/ui";
import { DEMO_OFFERS, DEMO_ONBOARDING_TASKS } from "@/lib/demoData";
import OfferDetailModal from "@/components/offers/OfferDetailModal";

export default function CandidateOffersClient() {
  const { user } = useAuth();

  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [tasks, setTasks] = useState<OnboardingTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const triggerReload = () => setReloadTick((n) => n + 1);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      if (!user) {
        if (active) {
          setOffers(DEMO_OFFERS);
          setTasks(DEMO_ONBOARDING_TASKS);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const [offersRes, tasksRes] = await Promise.all([
          listOffers({ scope: "me" }),
          listOnboardingTasks({ scope: "me" }),
        ]);
        if (!active) return;

        // Defense-in-depth client scoping: never display records belonging to another candidate.
        const ownOffers = (offersRes.offers ?? []).filter(
          (offer) =>
            (!offer.candidateId || offer.candidateId === user.id) &&
            offer.status !== "draft"
        );
        const ownTasks = (tasksRes.tasks ?? []).filter(
          (task) => task.candidateId === user.id
        );

        setOffers(ownOffers);
        setTasks(ownTasks);
      } catch (err) {
        if (!active) return;
        if (
          !(err instanceof ApiError) ||
          err.status === 401 ||
          err.status === 404
        ) {
          setOffers(DEMO_OFFERS);
          setTasks(DEMO_ONBOARDING_TASKS);
        } else {
          setError(err.message);
          setOffers([]);
          setTasks([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchData();
    return () => {
      active = false;
    };
  }, [user, reloadTick]);

  const tasksByOfferId = useMemo(() => {
    const map = new Map<string, OnboardingTask[]>();
    for (const task of tasks) {
      const list = map.get(task.offerId) ?? [];
      list.push(task);
      map.set(task.offerId, list);
    }
    return map;
  }, [tasks]);

  const pendingOffer = useMemo(
    () => offers.find((o) => o.status === "issued") ?? null,
    [offers]
  );

  const onboardingProgress = useMemo(
    () => computeOnboardingProgress(tasks),
    [tasks]
  );

  const selectedOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) ?? null,
    [offers, selectedOfferId]
  );

  const handleTaskStatusChange = async (
    task: OnboardingTask,
    status: OnboardingTaskStatus
  ) => {
    setBusyTaskId(task.id);
    setError(null);
    try {
      const { task: updated } = await updateOnboardingTask(task.id, { status });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not update onboarding task status."
      );
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Privacy & Refresh bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#181a20] px-3.5 py-1.5 text-xs text-slate-300 self-start">
          <Lock className="h-3.5 w-3.5 text-[#05d686]" aria-hidden="true" />
          <span>Private — only your offers and onboarding tasks are shown</span>
        </div>

        <button
          type="button"
          onClick={triggerReload}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-white/10 bg-[#181a20] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-[#05d686]/40 hover:text-white disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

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
          title="Could not load your offers"
          message={error}
          onRetry={triggerReload}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Action-required banner */}
      {!loading && pendingOffer && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#05d686]/35 bg-[#05d686]/10 p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#05d686]">
              Offer Awaiting Your Response
            </p>
            <h3 className="mt-1 text-lg font-bold text-white">
              {pendingOffer.jobTitle || "New Offer Letter"}
              {pendingOffer.companyName ? ` at ${pendingOffer.companyName}` : ""}
            </h3>
            <p className="text-sm text-slate-300 mt-0.5">
              {formatCompensation(pendingOffer.salaryAmount, pendingOffer.currency)}
              {pendingOffer.expiresAt
                ? ` · Respond by ${formatOfferDate(pendingOffer.expiresAt)}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedOfferId(pendingOffer.id)}
            className="shrink-0 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-5 py-2.5 text-sm font-bold text-[#0d1410] shadow-[0_0_20px_rgba(5,214,134,0.2)] cursor-pointer"
          >
            Review &amp; Respond
          </button>
        </div>
      )}

      {loading ? (
        <LoadingSpinner size="lg" label="Loading your offers & checklist..." centered />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Offers Column */}
          <section className="xl:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-base font-semibold text-white">
                <FileSignature
                  className="h-4 w-4 text-[#05d686]"
                  aria-hidden="true"
                />
                <span>My Offer Letters</span>
              </h2>
              <span className="text-xs text-slate-400">
                {offers.length} {offers.length === 1 ? "offer" : "offers"}
              </span>
            </div>

            {offers.length === 0 ? (
              <EmptyState
                icon={<FileSignature className="h-6 w-6" aria-hidden="true" />}
                title="No offer letters yet"
                description="When a hiring team issues an offer to your account, it will appear here for review and acceptance."
              />
            ) : (
              <div className="space-y-3">
                {offers.map((offer) => {
                  const offerTasks = tasksByOfferId.get(offer.id) ?? [];
                  const prog = computeOnboardingProgress(offerTasks);
                  return (
                    <article
                      key={offer.id}
                      className="rounded-2xl bg-[#181a20] border border-white/8 p-5 space-y-4 transition-colors hover:border-[#05d686]/30"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-white">
                            {offer.jobTitle || "Offer Letter"}
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {offer.companyName || "Employer"}
                            {offer.issuedAt
                              ? ` · Issued ${formatOfferDate(offer.issuedAt)}`
                              : ""}
                          </p>
                        </div>
                        <StatusBadge status={offer.status} size="md" />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl bg-[#13151b] border border-white/6 p-3.5 text-xs">
                        <div>
                          <span className="text-slate-400">Compensation</span>
                          <p className="mt-0.5 text-sm font-bold text-[#05d686]">
                            {formatCompensation(offer.salaryAmount, offer.currency)}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-400">Start Date</span>
                          <p className="mt-0.5 font-semibold text-white">
                            {formatOfferDate(offer.startDate)}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-400">
                            {offer.respondedAt ? "Responded" : "Expires"}
                          </span>
                          <p className="mt-0.5 font-semibold text-white">
                            {formatOfferDate(offer.respondedAt ?? offer.expiresAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <span className="text-xs text-slate-400">
                          Onboarding: {prog.completed}/{prog.total} completed
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedOfferId(offer.id)}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            offer.status === "issued"
                              ? "bg-[#05d686] hover:bg-[#04be77] text-[#0d1410]"
                              : "border border-white/10 bg-[#1c1f26] text-slate-200 hover:border-white/25 hover:text-white"
                          }`}
                        >
                          {offer.status === "issued"
                            ? "Review & Respond"
                            : "View Offer Letter"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Onboarding Checklist Column */}
          <section className="xl:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 text-base font-semibold text-white">
                <ClipboardList
                  className="h-4 w-4 text-[#05d686]"
                  aria-hidden="true"
                />
                <span>Onboarding Checklist</span>
              </h2>
              <span className="text-xs font-medium text-[#05d686]">
                {onboardingProgress.completed}/{onboardingProgress.total} ({onboardingProgress.percent}%)
              </span>
            </div>

            {tasks.length > 0 && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#181a20] border border-white/6">
                <div
                  className="h-full rounded-full bg-[#05d686] transition-all duration-300"
                  style={{ width: `${onboardingProgress.percent}%` }}
                />
              </div>
            )}

            {tasks.length === 0 ? (
              <EmptyState
                icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
                title="No onboarding tasks assigned"
                description="Once your offer is issued or accepted, onboarding steps assigned by HR will appear here."
              />
            ) : (
              <ul className="space-y-2.5">
                {tasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <li
                      key={task.id}
                      className="rounded-2xl bg-[#181a20] border border-white/8 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={`text-sm font-semibold ${
                                task.status === "completed"
                                  ? "text-slate-400 line-through"
                                  : "text-white"
                              }`}
                            >
                              {task.title}
                            </p>
                            {overdue && (
                              <StatusBadge
                                status="overdue"
                                label="Overdue"
                                variant="danger"
                              />
                            )}
                          </div>
                          {task.description && (
                            <p className="text-xs text-slate-400 mt-1">
                              {task.description}
                            </p>
                          )}
                        </div>
                        <StatusBadge status={task.status} />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/6">
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          Due: {formatOfferDate(task.dueDate)}
                        </span>

                        <select
                          value={task.status}
                          disabled={busyTaskId === task.id}
                          aria-label={`Update status for ${task.title}`}
                          onChange={(e) =>
                            handleTaskStatusChange(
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
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {selectedOffer && (
        <OfferDetailModal
          offer={selectedOffer}
          tasks={tasksByOfferId.get(selectedOffer.id) ?? []}
          mode="candidate"
          onClose={() => setSelectedOfferId(null)}
          onOfferUpdated={(updated) => {
            setOffers((prev) =>
              prev.map((o) => (o.id === updated.id ? updated : o))
            );
            setNotice(
              updated.status === "accepted"
                ? "Congratulations! You have accepted the offer."
                : "Your response declining this offer has been recorded."
            );
          }}
          onTasksChanged={triggerReload}
        />
      )}
    </div>
  );
}
