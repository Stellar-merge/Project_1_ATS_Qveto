"use client";

import React, { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileText,
  Plus,
  Send,
  X,
  XCircle,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  computeOnboardingProgress,
  createOnboardingTask,
  DEFAULT_ONBOARDING_STARTERS,
  formatCompensation,
  formatOfferDate,
  getTemplateLabel,
  isTaskOverdue,
  ONBOARDING_STATUS_OPTIONS,
  updateOfferStatus,
  updateOnboardingTask,
  type OfferRecord,
  type OnboardingTask,
  type OnboardingTaskStatus,
} from "@/lib/offers";
import { EmptyState, ErrorBanner, StatusBadge } from "@/components/ui";

export interface OfferDetailModalProps {
  offer: OfferRecord;
  tasks: OnboardingTask[];
  mode: "hr" | "candidate";
  onClose: () => void;
  onOfferUpdated: (updated: OfferRecord) => void;
  onTasksChanged: () => void;
}

export default function OfferDetailModal({
  offer,
  tasks,
  mode,
  onClose,
  onOfferUpdated,
  onTasksChanged,
}: OfferDetailModalProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmDecision, setConfirmDecision] = useState<
    "accepted" | "declined" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Add onboarding task form state (HR mode)
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDesc, setNewTaskDesc] = useState("");
  const [newTaskDue, setNewTaskDue] = useState("");
  const [addingTask, setAddingTask] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busyAction && !addingTask) {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, busyAction, addingTask]);

  const progress = computeOnboardingProgress(tasks);

  const handleCopyLetter = async () => {
    try {
      await navigator.clipboard.writeText(offer.letterBody);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Could not copy offer letter text to clipboard.");
    }
  };

  const handleStatusChange = async (
    nextStatus: "issued" | "accepted" | "declined"
  ) => {
    setBusyAction(nextStatus);
    setError(null);
    try {
      const { offer: updated } = await updateOfferStatus(offer.id, nextStatus);
      setConfirmDecision(null);
      onOfferUpdated(updated);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to update offer status."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) {
      setError("Task title is required.");
      return;
    }

    setAddingTask(true);
    setError(null);
    try {
      await createOnboardingTask({
        offerId: offer.id,
        candidateId: offer.candidateId ?? undefined,
        title,
        description: newTaskDesc.trim() || null,
        dueDate: newTaskDue || null,
      });
      setNewTaskTitle("");
      setNewTaskDesc("");
      setNewTaskDue("");
      onTasksChanged();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to create onboarding task."
      );
    } finally {
      setAddingTask(false);
    }
  };

  const handleTaskStatus = async (
    task: OnboardingTask,
    status: OnboardingTaskStatus
  ) => {
    setBusyAction(task.id);
    setError(null);
    try {
      await updateOnboardingTask(task.id, { status });
      onTasksChanged();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to update onboarding task."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddStarterChecklist = async () => {
    setBusyAction("starters");
    setError(null);
    try {
      for (const starter of DEFAULT_ONBOARDING_STARTERS) {
        await createOnboardingTask({
          offerId: offer.id,
          candidateId: offer.candidateId ?? undefined,
          title: starter.title,
          description: starter.description,
        });
      }
      onTasksChanged();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to add default onboarding tasks."
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offer-detail-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={() => {
          if (!busyAction && !addingTask) onClose();
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#181a20] border border-white/10 shadow-2xl">
        {/* Sticky header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-white/7 bg-[#181a20] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="offer-detail-modal-title"
                className="truncate text-lg font-bold text-white"
              >
                {offer.jobTitle || "Offer Letter"}
              </h2>
              <StatusBadge status={offer.status} />
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {offer.companyName ? `${offer.companyName} · ` : ""}
              {mode === "hr" && offer.candidateName
                ? `${offer.candidateName}${offer.candidateEmail ? ` (${offer.candidateEmail})` : ""} · `
                : ""}
              Template: {getTemplateLabel(offer.templateName)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(busyAction) || addingTask}
            aria-label="Close offer details"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/6 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <ErrorBanner
              title="Action error"
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          {/* Compensation & Key Dates */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#13151b] border border-white/7 p-3.5">
              <span className="text-[11px] font-medium text-slate-400">
                Compensation
              </span>
              <p className="mt-1 text-base font-bold text-[#05d686]">
                {formatCompensation(offer.salaryAmount, offer.currency)}
              </p>
            </div>
            <div className="rounded-xl bg-[#13151b] border border-white/7 p-3.5">
              <span className="text-[11px] font-medium text-slate-400">
                Start Date
              </span>
              <p className="mt-1 text-sm font-semibold text-white">
                {formatOfferDate(offer.startDate)}
              </p>
            </div>
            <div className="rounded-xl bg-[#13151b] border border-white/7 p-3.5">
              <span className="text-[11px] font-medium text-slate-400">
                Expires On
              </span>
              <p className="mt-1 text-sm font-semibold text-white">
                {formatOfferDate(offer.expiresAt)}
              </p>
            </div>
            <div className="rounded-xl bg-[#13151b] border border-white/7 p-3.5">
              <span className="text-[11px] font-medium text-slate-400">
                {offer.respondedAt ? "Responded" : "Issued"}
              </span>
              <p className="mt-1 text-sm font-semibold text-white">
                {formatOfferDate(offer.respondedAt ?? offer.issuedAt)}
              </p>
            </div>
          </div>

          {/* HR Issue Control */}
          {mode === "hr" && offer.status === "draft" && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#05d686]/25 bg-[#05d686]/8 px-4 py-3.5">
              <div>
                <p className="text-sm font-semibold text-white">
                  Ready to send this offer?
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  Issuing makes this offer visible to the candidate for acceptance or decline.
                </p>
              </div>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleStatusChange("issued")}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs sm:text-sm font-bold text-[#0d1410] disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{busyAction === "issued" ? "Issuing..." : "Issue Offer"}</span>
              </button>
            </div>
          )}

          {/* Candidate Accept / Decline Control */}
          {mode === "candidate" && offer.status === "issued" && (
            <div className="rounded-xl border border-[#05d686]/30 bg-[#05d686]/8 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Your response is requested
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Review the offer terms carefully below before accepting or declining.
                  </p>
                </div>

                {!confirmDecision && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => setConfirmDecision("declined")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-4 py-2 text-xs sm:text-sm font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-60 cursor-pointer"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Decline</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => setConfirmDecision("accepted")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs sm:text-sm font-bold text-[#0d1410] disabled:opacity-60 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Accept Offer</span>
                    </button>
                  </div>
                )}
              </div>

              {confirmDecision && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#13151b] px-4 py-3">
                  <p className="text-xs text-slate-200">
                    Confirm you want to{" "}
                    <strong
                      className={
                        confirmDecision === "accepted"
                          ? "text-[#05d686]"
                          : "text-rose-300"
                      }
                    >
                      {confirmDecision === "accepted" ? "accept" : "decline"}
                    </strong>{" "}
                    this offer? This decision is recorded immediately.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDecision(null)}
                      disabled={busyAction !== null}
                      className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleStatusChange(confirmDecision)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60 ${
                        confirmDecision === "accepted"
                          ? "bg-[#05d686] text-[#0d1410] hover:bg-[#04be77]"
                          : "bg-rose-500 text-white hover:bg-rose-400"
                      }`}
                    >
                      {busyAction
                        ? "Submitting..."
                        : confirmDecision === "accepted"
                        ? "Confirm Accept"
                        : "Confirm Decline"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Offer Letter Document */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                <FileText className="h-4 w-4 text-[#05d686]" aria-hidden="true" />
                <span>Offer Letter</span>
              </h3>
              <button
                type="button"
                onClick={handleCopyLetter}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1c1f26] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-white/20 hover:text-white cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#05d686]" aria-hidden="true" />
                    <span className="text-[#05d686]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
            <div className="rounded-xl border border-white/8 bg-[#13151b] p-5 sm:p-6">
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-200">
                {offer.letterBody}
              </pre>
            </div>
          </section>

          {/* Onboarding Checklist */}
          <section className="space-y-4 pt-2 border-t border-white/7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                  <ClipboardList
                    className="h-4 w-4 text-[#05d686]"
                    aria-hidden="true"
                  />
                  <span>Onboarding Checklist</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {progress.completed} of {progress.total} tasks completed ({progress.percent}%)
                </p>
              </div>
              {mode === "hr" && tasks.length === 0 && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleAddStarterChecklist}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#05d686]/30 bg-[#05d686]/10 px-3 py-1.5 text-xs font-medium text-[#05d686] hover:bg-[#05d686]/20 disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {busyAction === "starters"
                      ? "Adding..."
                      : "Add Starter Checklist"}
                  </span>
                </button>
              )}
            </div>

            {progress.total > 0 && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#13151b] border border-white/6">
                <div
                  className="h-full rounded-full bg-[#05d686] transition-all duration-300"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            )}

            {tasks.length === 0 ? (
              <EmptyState
                title="No onboarding tasks yet"
                description={
                  mode === "hr"
                    ? "Add custom tasks below or populate the starter checklist."
                    : "Your hiring team has not assigned onboarding tasks for this offer yet."
                }
                className="py-8"
              />
            ) : (
              <ul className="space-y-2.5">
                {tasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <li
                      key={task.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/7 bg-[#13151b] px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-medium ${
                              task.status === "completed"
                                ? "text-slate-400 line-through"
                                : "text-white"
                            }`}
                          >
                            {task.title}
                          </span>
                          <StatusBadge status={task.status} />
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
                        {task.dueDate && (
                          <p className="inline-flex items-center gap-1 text-[11px] text-slate-500 mt-1">
                            <Calendar className="h-3 w-3" aria-hidden="true" />
                            <span>Due {formatOfferDate(task.dueDate)}</span>
                          </p>
                        )}
                      </div>

                      <select
                        value={task.status}
                        disabled={busyAction === task.id}
                        aria-label={`Update status for ${task.title}`}
                        onChange={(e) =>
                          handleTaskStatus(
                            task,
                            e.target.value as OnboardingTaskStatus
                          )
                        }
                        className="shrink-0 rounded-lg border border-white/10 bg-[#181a20] px-3 py-1.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-[#05d686] disabled:opacity-50"
                      >
                        {ONBOARDING_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </li>
                  );
                })}
              </ul>
            )}

            {mode === "hr" && (
              <form
                onSubmit={handleAddTask}
                className="rounded-xl border border-white/7 bg-[#13151b]/70 p-4 space-y-3"
              >
                <p className="text-xs font-semibold text-slate-300">
                  Add Onboarding Task
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Task title *"
                    aria-label="New onboarding task title"
                    required
                    className="sm:col-span-2 rounded-lg bg-[#181a20] border border-white/8 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
                  />
                  <input
                    type="date"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    aria-label="Task due date"
                    className="rounded-lg bg-[#181a20] border border-white/8 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#05d686]"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    placeholder="Optional instructions for candidate"
                    aria-label="New onboarding task description"
                    className="flex-1 rounded-lg bg-[#181a20] border border-white/8 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
                  />
                  <button
                    type="submit"
                    disabled={addingTask}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs font-bold text-[#0d1410] disabled:opacity-60 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{addingTask ? "Adding..." : "Add Task"}</span>
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
