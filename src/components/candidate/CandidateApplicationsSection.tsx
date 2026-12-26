"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Clock, FileText, MapPin } from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  getMyApplications,
  STAGE_ORDER,
  type CandidateApplication,
} from "@/lib/applications";
import { formatJobDate } from "@/lib/jobs";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
} from "@/components/ui";
import { DEMO_CANDIDATE_APPLICATIONS } from "@/lib/demoData";

interface CandidateApplicationsSectionProps {
  refreshTrigger?: number;
}

export default function CandidateApplicationsSection({
  refreshTrigger = 0,
}: CandidateApplicationsSectionProps) {
  const [applications, setApplications] = useState<CandidateApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getMyApplications();
        if (!active) return;
        setApplications(Array.isArray(data.applications) ? data.applications : []);
      } catch (err) {
        if (!active) return;
        if (
          !(err instanceof ApiError) ||
          err.status === 401 ||
          err.status === 404
        ) {
          setApplications(DEMO_CANDIDATE_APPLICATIONS);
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
  }, [refreshTrigger, reloadTick]);

  return (
    <div className="rounded-2xl bg-[#181a20] border border-white/8 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white">My Applications</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Track your live stage progression across submitted roles.
          </p>
        </div>
        <Link
          href="/jobs"
          className="text-xs font-semibold text-[#05d686] hover:underline"
        >
          Browse Open Jobs →
        </Link>
      </div>

      {loading && <LoadingSpinner size="sm" label="Loading applications..." />}

      {!loading && error && (
        <ErrorBanner
          title="Could not load applications"
          message={error}
          onRetry={() => setReloadTick((n) => n + 1)}
        />
      )}

      {!loading && !error && applications.length === 0 && (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" aria-hidden="true" />}
          title="No applications submitted yet"
          description="Explore open positions on the Job Board and submit your first application."
          action={
            <Link
              href="/jobs"
              className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs font-bold text-[#0d1410] transition-colors"
            >
              Explore Jobs
            </Link>
          }
          className="py-8"
        />
      )}

      {!loading && !error && applications.length > 0 && (
        <div className="space-y-4">
          {applications.map((app) => {
            const currentIdx = STAGE_ORDER.indexOf(app.stage);
            return (
              <div
                key={app.id}
                className="rounded-2xl bg-[#1c1f26] border border-white/7 p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/jobs/${encodeURIComponent(app.jobId)}`}
                      className="text-sm sm:text-base font-bold text-white hover:text-[#05d686] transition-colors"
                    >
                      {app.jobTitle}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                      <span>{app.companyName}</span>
                      {app.jobLocation && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {app.jobLocation}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Applied {formatJobDate(app.appliedAt)}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={app.stage} size="md" />
                </div>

                {/* Live 5-stage progression tracker */}
                <div className="grid grid-cols-5 gap-1.5 pt-1">
                  {STAGE_ORDER.map((stage, idx) => {
                    const reached = idx <= currentIdx;
                    const isCurrent = idx === currentIdx;
                    return (
                      <div key={stage} className="space-y-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            reached
                              ? "bg-[#05d686] shadow-[0_0_8px_rgba(5,214,134,0.4)]"
                              : "bg-[#13151b]"
                          }`}
                        />
                        <p
                          className={`text-[10px] sm:text-[11px] font-medium truncate ${
                            isCurrent
                              ? "text-[#05d686] font-semibold"
                              : reached
                              ? "text-slate-300"
                              : "text-slate-500"
                          }`}
                        >
                          {stage}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/6 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#05d686]" />
                    {app.resumeFilename ?? "No resume attached"}
                  </span>
                  <span>
                    {app.stageHistory.length}{" "}
                    {app.stageHistory.length === 1 ? "event" : "events"} in
                    history
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
