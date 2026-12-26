"use client";

import React, { useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  Video,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DEMO_INTERVIEWS, type DemoInterview } from "@/lib/demoData";
import { formatJobDate } from "@/lib/jobs";
import { EmptyState, StatusBadge } from "@/components/ui";

export default function InterviewsClient() {
  const { user } = useAuth();
  const isCandidate = user?.role === "CANDIDATE";

  const [interviews, setInterviews] = useState<DemoInterview[]>(DEMO_INTERVIEWS);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);

  const [candidateName, setCandidateName] = useState("");
  const [jobTitle, setJobTitle] = useState("Senior Full-Stack Engineer (Next.js & Node.js)");
  const [title, setTitle] = useState("");
  const [interviewType, setInterviewType] = useState<DemoInterview["interviewType"]>("VIDEO");
  const [scheduledStart, setScheduledStart] = useState("");
  const [meetingLink, setMeetingLink] = useState("");

  const filtered = interviews.filter((item) =>
    statusFilter ? item.status === statusFilter : true
  );

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateName.trim() || !title.trim() || !scheduledStart) return;
    const startIso = new Date(scheduledStart).toISOString();
    const endIso = new Date(new Date(scheduledStart).getTime() + 60 * 60 * 1000).toISOString();

    const created: DemoInterview = {
      id: `int-${Date.now()}`,
      applicationId: "60000000-0000-4000-8000-000000000001",
      jobTitle,
      companyName: "Qveto Systems Inc.",
      candidateName: candidateName.trim(),
      candidateEmail: `${candidateName.trim().toLowerCase().replace(/\s+/g, ".")}@ats-qveto.invalid`,
      interviewerName: user?.fullName ?? "HR Demo",
      title: title.trim(),
      interviewType,
      scheduledStart: startIso,
      scheduledEnd: endIso,
      meetingLinkOrLocation: meetingLink.trim() || "https://meet.qveto.example.invalid/session",
      status: "scheduled",
      notes: "Scheduled via ATS Interviews workspace.",
    };

    setInterviews((prev) => [created, ...prev]);
    setModalOpen(false);
    setCandidateName("");
    setTitle("");
    setScheduledStart("");
    setMeetingLink("");
  };

  const handleCancel = (id: string) => {
    setInterviews((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: "cancelled" } : item
      )
    );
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
              : "Schedule interviews, manage participants, and review feedback."}
          </p>
        </div>

        {!isCandidate && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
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

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="w-6 h-6" />}
          title="No interviews found"
          description="No interview events match the selected filter."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((item) => (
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
                <span className="inline-flex items-center gap-1.5 sm:col-span-2 truncate text-slate-400">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  {item.meetingLinkOrLocation}
                </span>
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

              {!isCandidate && item.status === "scheduled" && (
                <div className="flex justify-end pt-2 border-t border-white/6">
                  <button
                    type="button"
                    onClick={() => handleCancel(item.id)}
                    className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                  >
                    Cancel Interview
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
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
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSchedule} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Candidate Name
                </label>
                <input
                  type="text"
                  required
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#05d686]"
                />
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
                    onChange={(e) =>
                      setInterviewType(
                        e.target.value as DemoInterview["interviewType"]
                      )
                    }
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
                  Role
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className="w-full rounded-xl bg-[#13151b] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#05d686]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs font-bold text-[#0d1410] cursor-pointer"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
