"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquarePlus,
  Plus,
  Video,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { getHrApplications, type HrApplication } from "@/lib/applications";
import { DEMO_HR_APPLICATIONS, DEMO_INTERVIEWS } from "@/lib/demoData";
import {
  createInterview,
  listInterviews,
  submitInterviewFeedback,
  updateInterview,
  type InterviewEvent,
  type InterviewRecommendation,
  type InterviewType,
} from "@/lib/interviews";
import { formatJobDate } from "@/lib/jobs";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
} from "@/components/ui";

export default function InterviewsClient() {
  const { user } = useAuth();
  const isCandidate = user?.role === "CANDIDATE";

  const [interviews, setInterviews] = useState<InterviewEvent[]>([]);
  const [hrApps, setHrApps] = useState<HrApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [reloadTick, setReloadTick] = useState(0);

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [applicationId, setApplicationId] = useState("");
  const [title, setTitle] = useState("");
  const [interviewType, setInterviewType] = useState<InterviewType>("VIDEO");
  const [scheduledStart, setScheduledStart] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [feedbackTarget, setFeedbackTarget] = useState<InterviewEvent | null>(null);
  const [fbRating, setFbRating] = useState(5);
  const [fbRec, setFbRec] = useState<InterviewRecommendation>("yes");
  const [fbSummary, setFbSummary] = useState("");
  const [savingFeedback, setSavingFeedback] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await listInterviews(statusFilter || undefined);
        if (!active) return;
        setInterviews(res.interviews);

        if (!isCandidate && user) {
          try {
            const appsRes = await getHrApplications({ limit: 50 });
            if (active) {
              setHrApps(appsRes.applications);
              if (appsRes.applications[0] && !applicationId) {
                setApplicationId(appsRes.applications[0].id);
              }
            }
          } catch {
            // Non-blocking
          }
        }
      } catch (err) {
        if (!active) return;
        if (
          !(err instanceof ApiError) ||
          err.status === 401 ||
          err.status === 404
        ) {
          const demoFiltered = (DEMO_INTERVIEWS as InterviewEvent[]).filter((item) =>
            statusFilter ? item.status === statusFilter : true
          );
          setInterviews(demoFiltered);
          setHrApps(DEMO_HR_APPLICATIONS);
          if (DEMO_HR_APPLICATIONS[0] && !applicationId) {
            setApplicationId(DEMO_HR_APPLICATIONS[0].id);
          }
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
  }, [statusFilter, isCandidate, user, reloadTick]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicationId || !title.trim() || !scheduledStart) return;

    setSaving(true);
    setModalError(null);
    const startIso = new Date(scheduledStart).toISOString();
    const endIso = new Date(
      new Date(scheduledStart).getTime() + 60 * 60 * 1000
    ).toISOString();

    try {
      const res = await createInterview({
        applicationId,
        title: title.trim(),
        interviewType,
        scheduledStart: startIso,
        scheduledEnd: endIso,
        meetingLinkOrLocation: meetingLink.trim() || null,
        notes: notes.trim() || null,
      });
      setInterviews((prev) => [res.interview, ...prev]);
      setScheduleOpen(false);
      setTitle("");
      setScheduledStart("");
      setMeetingLink("");
      setNotes("");
    } catch (err) {
      if (!(err instanceof ApiError) || err.status === 401 || err.status === 404) {
        const matchedApp = hrApps.find((a) => a.id === applicationId);
        const demoCreated: InterviewEvent = {
          id: `demo-int-${interviews.length + 1}`,
          applicationId,
          jobTitle: matchedApp?.jobTitle ?? "Engineering Role",
          companyName: matchedApp?.companyName ?? "Qveto Systems Inc.",
          candidateName: matchedApp?.candidateName ?? "Candidate",
          candidateEmail: matchedApp?.candidateEmail ?? "candidate@ats-qveto.invalid",
          interviewerName: user?.fullName ?? "HR Demo",
          title: title.trim(),
          interviewType,
          scheduledStart: startIso,
          scheduledEnd: endIso,
          meetingLinkOrLocation:
            meetingLink.trim() || "https://meet.qveto.example.invalid/session",
          status: "scheduled",
          notes: notes.trim(),
        };
        setInterviews((prev) => [demoCreated, ...prev]);
        setScheduleOpen(false);
        setTitle("");
        setScheduledStart("");
        setMeetingLink("");
        setNotes("");
      } else {
        setModalError(err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      const res = await updateInterview(id, { status: "cancelled" });
      setInterviews((prev) =>
        prev.map((item) => (item.id === id ? res.interview : item))
      );
    } catch {
      setInterviews((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: "cancelled" } : item
        )
      );
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackTarget || !fbSummary.trim()) return;
    setSavingFeedback(true);
    try {
      const res = await submitInterviewFeedback(feedbackTarget.id, {
        rating: fbRating,
        recommendation: fbRec,
        summary: fbSummary.trim(),
      });
      setInterviews((prev) =>
        prev.map((item) => (item.id === res.interview.id ? res.interview : item))
      );
      setFeedbackTarget(null);
      setFbSummary("");
    } catch {
      setInterviews((prev) =>
        prev.map((item) =>
          item.id === feedbackTarget.id
            ? {
                ...item,
                status: "completed",
                feedback: {
                  rating: fbRating,
                  recommendation: fbRec,
                  summary: fbSummary.trim(),
                },
              }
            : item
        )
      );
      setFeedbackTarget(null);
      setFbSummary("");
    } finally {
      setSavingFeedback(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Interviews
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {isCandidate
              ? "View your upcoming and completed interview sessions."
              : "Schedule interviews, manage participants, and record feedback."}
          </p>
        </div>

        {!isCandidate && (
          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2.5 text-sm font-bold text-[#0d1410] transition-colors cursor-pointer self-start"
          >
            <Plus className="w-4 h-4" />
            Schedule Interview
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-[#181a20] border border-white/8 rounded-2xl p-3">
        {[
          { label: "All", value: "" },
          { label: "Scheduled", value: "scheduled" },
          { label: "Completed", value: "completed" },
          { label: "Cancelled", value: "cancelled" },
        ].map((tab) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              statusFilter === tab.value
                ? "bg-[#05d686] text-[#0d1410]"
                : "text-slate-400 hover:text-white hover:bg-white/5"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && <LoadingSpinner size="lg" label="Loading interviews..." fullHeight />}

      {!loading && error && (
        <ErrorBanner
          title="Could not load interviews"
          message={error}
          onRetry={() => setReloadTick((n) => n + 1)}
        />
      )}

      {!loading && !error && interviews.length === 0 && (
        <EmptyState
          icon={<CalendarClock className="w-6 h-6" />}
          title="No interviews found"
          description="No interview events match the selected filter."
        />
      )}

      {!loading && !error && interviews.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {interviews.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-[#181a20] border border-white/8 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white">{item.title}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {item.candidateName} · {item.jobTitle}
                  </p>
                </div>
                <StatusBadge
                  status={item.status}
                  variant={
                    item.status === "completed"
                      ? "success"
                      : item.status === "cancelled"
                      ? "danger"
                      : "info"
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#05d686]" />
                  {formatJobDate(item.scheduledStart)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-sky-400" />
                  {item.interviewType} · {item.interviewerName}
                </span>
                {item.meetingLinkOrLocation && (
                  <span className="inline-flex items-center gap-1.5 sm:col-span-2 truncate text-slate-400">
                    <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    {item.meetingLinkOrLocation}
                  </span>
                )}
              </div>

              {item.feedback && (
                <div className="rounded-xl bg-[#13151b] border border-[#05d686]/20 p-3 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#05d686] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Feedback · {item.feedback.rating}/5 ({item.feedback.recommendation})
                  </p>
                  <p className="text-xs text-slate-300">{item.feedback.summary}</p>
                </div>
              )}

              {!isCandidate && item.status !== "cancelled" && (
                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-white/6">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackTarget(item);
                      setFbRating(item.feedback?.rating ?? 5);
                      setFbSummary(item.feedback?.summary ?? "");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#1c1f26] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#05d686]/40 cursor-pointer"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5 text-[#05d686]" />
                    {item.feedback ? "Edit Feedback" : "Add Feedback"}
                  </button>
                  {item.status === "scheduled" && (
                    <button
                      type="button"
                      onClick={() => void handleCancel(item.id)}
                      className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Schedule Modal */}
      {scheduleOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#181a20] border border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Schedule Interview</h2>
              <button
                type="button"
                onClick={() => setScheduleOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && <ErrorBanner message={modalError} />}

            <form onSubmit={handleSchedule} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Candidate Application
                </label>
                <select
                  required
                  value={applicationId}
                  onChange={(e) => setApplicationId(e.target.value)}
                  className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#05d686]"
                >
                  {hrApps.length === 0 ? (
                    <option value="">No applications available</option>
                  ) : (
                    hrApps.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.candidateName} — {a.jobTitle}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Interview Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Technical Round 1"
                  className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#05d686]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Type
                  </label>
                  <select
                    value={interviewType}
                    onChange={(e) => setInterviewType(e.target.value as InterviewType)}
                    className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#05d686]"
                  >
                    <option value="VIDEO">Video</option>
                    <option value="TECHNICAL">Technical</option>
                    <option value="PHONE">Phone</option>
                    <option value="ONSITE">Onsite</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Start Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={scheduledStart}
                    onChange={(e) => setScheduledStart(e.target.value)}
                    className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#05d686]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Meeting Link / Location
                </label>
                <input
                  type="text"
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  placeholder="https://meet.qveto.example.invalid/round-1"
                  className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#05d686]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Topics to cover..."
                  className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#05d686]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setScheduleOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !applicationId}
                  className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs font-bold text-[#0d1410] cursor-pointer disabled:opacity-60"
                >
                  {saving ? "Scheduling..." : "Save Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {feedbackTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#181a20] border border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Interview Feedback — {feedbackTarget.candidateName}
              </h2>
              <button
                type="button"
                onClick={() => setFeedbackTarget(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitFeedback} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Rating (1–5)
                  </label>
                  <select
                    value={fbRating}
                    onChange={(e) => setFbRating(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3 py-2 text-sm text-white"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Recommendation
                  </label>
                  <select
                    value={fbRec}
                    onChange={(e) =>
                      setFbRec(e.target.value as InterviewRecommendation)
                    }
                    className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3 py-2 text-sm text-white"
                  >
                    <option value="strong_yes">Strong Yes</option>
                    <option value="yes">Yes</option>
                    <option value="neutral">Neutral</option>
                    <option value="no">No</option>
                    <option value="strong_no">Strong No</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Summary
                </label>
                <textarea
                  rows={3}
                  required
                  value={fbSummary}
                  onChange={(e) => setFbSummary(e.target.value)}
                  placeholder="Key strengths, technical depth, and hiring signal..."
                  className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#05d686]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFeedbackTarget(null)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingFeedback}
                  className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs font-bold text-[#0d1410] cursor-pointer disabled:opacity-60"
                >
                  {savingFeedback ? "Saving..." : "Submit Feedback"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
