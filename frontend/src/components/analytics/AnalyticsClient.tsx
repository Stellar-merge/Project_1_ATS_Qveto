"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Briefcase, Clock, TrendingUp, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { STAGE_ORDER } from "@/lib/applications";
import { DEMO_HR_APPLICATIONS, DEMO_JOBS, DEMO_OFFERS } from "@/lib/demoData";
import { listJobs, type Job } from "@/lib/jobs";
import { LoadingSpinner } from "@/components/ui";

interface AnalyticsResponse {
  openJobsCount: number;
  totalApplications: number;
  avgTimeToHireDays: number | null;
  offerAcceptanceRate: number;
  stageCounts: Array<{ stage: string; count: number }>;
}

export default function AnalyticsClient() {
  const [selectedJobId, setSelectedJobId] = useState("");
  const [jobs, setJobs] = useState<Job[]>(DEMO_JOBS);
  const [metrics, setMetrics] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadJobs = async () => {
      try {
        const res = await listJobs({ scope: "manage", limit: 50 });
        if (active && res.jobs.length > 0) setJobs(res.jobs);
      } catch {
        // Keep demo jobs fallback
      }
    };
    void loadJobs();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadAnalytics = async () => {
      setLoading(true);
      try {
        const qs = selectedJobId
          ? `?jobId=${encodeURIComponent(selectedJobId)}`
          : "";
        const data = await apiFetch<AnalyticsResponse>(`/analytics/hiring${qs}`);
        if (active) setMetrics(data);
      } catch {
        if (!active) return;
        const filteredApps = DEMO_HR_APPLICATIONS.filter((app) =>
          selectedJobId ? app.jobId === selectedJobId : true
        );
        const issued = DEMO_OFFERS.filter((o) => o.status !== "draft");
        const accepted = DEMO_OFFERS.filter((o) => o.status === "accepted").length;
        setMetrics({
          openJobsCount: DEMO_JOBS.filter((j) => j.status === "published").length,
          totalApplications: filteredApps.length,
          avgTimeToHireDays: 14,
          offerAcceptanceRate:
            issued.length > 0 ? Math.round((accepted / issued.length) * 100) : 0,
          stageCounts: STAGE_ORDER.map((stage) => ({
            stage,
            count: filteredApps.filter((a) => a.stage === stage).length,
          })),
        });
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadAnalytics();
    return () => {
      active = false;
    };
  }, [selectedJobId]);

  const totalApps = metrics?.totalApplications ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Hiring Analytics
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Pipeline conversion, open requisitions, and offer acceptance metrics.
          </p>
        </div>

        <select
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
          aria-label="Filter analytics by job"
          className="rounded-xl bg-[#181a20] border border-white/10 px-3.5 py-2 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
        >
          <option value="">All Jobs</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
      </div>

      {loading || !metrics ? (
        <LoadingSpinner size="lg" label="Computing hiring analytics..." fullHeight />
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#181a20] border border-white/8 p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Open Jobs</span>
                <Briefcase className="w-4 h-4 text-[#05d686]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {metrics.openJobsCount}
              </p>
            </div>
            <div className="rounded-2xl bg-[#181a20] border border-white/8 p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Applications</span>
                <Users className="w-4 h-4 text-sky-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">{totalApps}</p>
            </div>
            <div className="rounded-2xl bg-[#181a20] border border-white/8 p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Avg Time-to-Hire</span>
                <Clock className="w-4 h-4 text-amber-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {metrics.avgTimeToHireDays != null
                  ? `${metrics.avgTimeToHireDays} days`
                  : "—"}
              </p>
            </div>
            <div className="rounded-2xl bg-[#181a20] border border-white/8 p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>Offer Acceptance</span>
                <TrendingUp className="w-4 h-4 text-[#05d686]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {metrics.offerAcceptanceRate}%
              </p>
            </div>
          </div>

          {/* Stage Funnel */}
          <div className="rounded-2xl bg-[#181a20] border border-white/8 p-6 space-y-5">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#05d686]" />
              <h2 className="text-base font-bold text-white">
                Pipeline Stage Distribution
              </h2>
            </div>

            <div className="space-y-4">
              {metrics.stageCounts.map(({ stage, count }) => {
                const pct =
                  totalApps > 0 ? Math.round((count / totalApps) * 100) : 0;
                return (
                  <div key={stage} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">
                        {stage}
                      </span>
                      <span className="text-slate-400">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#13151b] overflow-hidden">
                      <div
                        className="h-2 rounded-full bg-[#05d686] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
