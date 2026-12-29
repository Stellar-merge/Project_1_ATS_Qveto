"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  FileText,
  RotateCcw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  analyzeResumePublic,
  formatFileSize,
  MAX_RESUME_SIZE_MB,
  uploadResume,
  validateResumeFile,
  type ATSAnalysisResult,
  type ResumeMetadata,
} from "@/lib/candidate";
import {
  EMPLOYMENT_TYPE_LABELS,
  listJobs,
  type Job,
} from "@/lib/jobs";
import { ErrorBanner, LoadingSpinner, StatusBadge } from "@/components/ui";

type TargetMode = "job" | "custom";

function getScoreColor(score: number): { text: string; bar: string } {
  if (score >= 85) {
    return { text: "text-[#05d686]", bar: "bg-[#05d686]" };
  }
  if (score >= 70) {
    return { text: "text-sky-400", bar: "bg-sky-400" };
  }
  return { text: "text-amber-400", bar: "bg-amber-400" };
}

export default function ATSChecker() {
  const searchParams = useSearchParams();
  const initialJobId = searchParams?.get("jobId") ?? "";
  const { user } = useAuth();

  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [showResumeText, setShowResumeText] = useState(false);

  const [targetMode, setTargetMode] = useState<TargetMode>("job");
  const [publishedJobs, setPublishedJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [customJobDescription, setCustomJobDescription] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState<{
    message: string;
    status?: number;
  } | null>(null);
  const [savedResume, setSavedResume] = useState<ResumeMetadata | null>(null);
  const [analysis, setAnalysis] = useState<ATSAnalysisResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const loadPublishedJobs = async () => {
      setJobsLoading(true);
      setJobsError(null);
      try {
        const data = await listJobs({ status: "published", limit: 50 });
        if (!active) return;
        setPublishedJobs(data.jobs);
        if (initialJobId && data.jobs.some((j) => j.id === initialJobId)) {
          setSelectedJobId(initialJobId);
          setTargetMode("job");
        }
      } catch (err) {
        if (!active) return;
        setJobsError(
          err instanceof ApiError
            ? err.message
            : "Published jobs could not be loaded. You can still paste a job description."
        );
      } finally {
        if (active) setJobsLoading(false);
      }
    };

    void loadPublishedJobs();
    return () => {
      active = false;
    };
  }, [initialJobId]);

  const selectedJob = publishedJobs.find((j) => j.id === selectedJobId) ?? null;

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const validateAndSetFile = (file: File) => {
    setApiError(null);
    setAnalysis(null);
    setSavedResume(null);
    setStatusMessage(null);

    const fileError = validateResumeFile(file);
    if (fileError) {
      setValidationError(fileError);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setValidationError(null);
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const removeFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
    setValidationError(null);
    setAnalysis(null);
    setSavedResume(null);
    setStatusMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const resetResults = () => {
    setAnalysis(null);
    setSavedResume(null);
    setStatusMessage(null);
    setApiError(null);
  };

  const handleCheckATS = async () => {
    setApiError(null);
    setValidationError(null);
    setAnalysis(null);
    setSavedResume(null);
    setStatusMessage(null);

    const trimmedResumeText = resumeText.trim();
    if (!selectedFile && !trimmedResumeText) {
      setValidationError(
        `Please upload a PDF, DOCX, or TXT resume (max ${MAX_RESUME_SIZE_MB} MB) or paste your resume text below.`
      );
      return;
    }

    if (selectedFile) {
      const fileError = validateResumeFile(selectedFile);
      if (fileError) {
        setValidationError(fileError);
        return;
      }
    }

    const effectiveJobId =
      targetMode === "job" && selectedJobId ? selectedJobId : undefined;
    const effectiveJobDescription =
      targetMode === "custom" ? customJobDescription.trim() || undefined : undefined;

    const options = {
      jobId: effectiveJobId,
      jobDescription: effectiveJobDescription,
      resumeText: trimmedResumeText || undefined,
    };

    setIsAnalyzing(true);
    try {
      let data;
      if (user) {
        try {
          data = await uploadResume(selectedFile, options);
        } catch (err) {
          // If session expired, allow seamless public ATS check without blocking
          if (err instanceof ApiError && err.status === 401) {
            data = await analyzeResumePublic(selectedFile, options);
          } else {
            throw err;
          }
        }
      } else {
        data = await analyzeResumePublic(selectedFile, options);
      }

      if (data.resume) {
        setSavedResume(data.resume);
      }
      if (data.analysis) {
        setAnalysis(data.analysis);
      }
      setStatusMessage(
        data.message ??
          (data.analysis
            ? "Resume analyzed successfully."
            : "Resume uploaded privately to the server.")
      );
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) {
          setApiError({
            status: 404,
            message:
              "ATS analysis API is not available on the backend server.",
          });
        } else {
          setApiError({ status: err.status, message: err.message });
        }
      } else {
        setApiError({
          message:
            "Unable to reach the backend server. Ensure the Express API is running and try again.",
        });
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="w-full">
      <div className="bg-[#181a20] rounded-[26px] border border-white/8 shadow-[0_12px_45px_rgba(0,0,0,0.5)] p-6 sm:p-9 lg:p-11">
        {/* Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-[28px] font-bold text-white tracking-tight">
            ATS Resume Checker
          </h1>
          <span className="inline-flex items-center px-4 py-1.5 rounded-full text-xs font-semibold bg-[#05d686]/10 text-[#05d686] border border-[#05d686]/25 self-start sm:self-center shadow-[0_0_12px_rgba(5,214,134,0.1)]">
            Smart ATS Analysis
          </span>
        </div>

        <p className="text-slate-400 text-sm mt-3.5 leading-relaxed max-w-4xl font-normal">
          Upload your resume with drag and drop, compare it against a published job
          or pasted job description, and get server-backed ATS insights stored
          privately under your account.
        </p>

        {/* Two-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 mt-8 items-start">
          {/* Left Column: Upload & Job Description */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-sm font-semibold text-slate-200">
                  1. Upload Resume
                </span>
                <span className="text-[11px] text-slate-400">
                  PDF, DOCX, TXT · Max {MAX_RESUME_SIZE_MB} MB
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={handleChange}
                className="hidden"
                id="resume-file-input"
              />

              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                aria-label="Upload resume file"
                className={`border-2 border-dashed rounded-2xl py-9 px-6 flex flex-col items-center justify-center text-center transition-all cursor-pointer relative focus:outline-none focus:ring-2 focus:ring-[#05d686]/50 ${
                  validationError
                    ? "border-rose-500/60 bg-rose-500/5"
                    : dragActive
                    ? "border-[#05d686] bg-[#05d686]/10"
                    : selectedFile
                    ? "border-[#05d686]/45 bg-[#13151b]"
                    : "border-[#2b2f3a] bg-[#13151b]/80 hover:bg-[#151821] hover:border-[#05d686]/70"
                }`}
              >
                {!selectedFile ? (
                  <>
                    <div className="w-14 h-14 rounded-full bg-[#05d686]/10 border border-[#05d686]/20 flex items-center justify-center text-[#05d686] mb-3.5 shadow-[0_0_15px_rgba(5,214,134,0.12)]">
                      <Upload className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-white mb-1">
                      Drag &amp; drop your resume here
                    </h3>
                    <p className="text-xs text-slate-400 font-normal mb-4">
                      PDF, DOCX, or TXT • up to {MAX_RESUME_SIZE_MB} MB
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                      className="px-6 py-2 bg-[#05d686] hover:bg-[#04be77] text-[#0d1410] text-xs sm:text-sm font-semibold rounded-full shadow-[0_0_18px_rgba(5,214,134,0.25)] transition-all cursor-pointer active:scale-95"
                    >
                      Choose File
                    </button>
                  </>
                ) : (
                  <div className="w-full flex flex-col items-center py-1">
                    <div className="w-12 h-12 rounded-full bg-[#05d686]/10 text-[#05d686] flex items-center justify-center mb-3 border border-[#05d686]/25">
                      <FileText className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="text-center max-w-xs">
                      <p className="text-sm font-bold text-white truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {formatFileSize(selectedFile.size)} • Validated &amp; ready
                      </p>
                    </div>
                    <div className="flex items-center gap-3 mt-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        className="text-xs font-semibold text-[#05d686] hover:underline cursor-pointer"
                      >
                        Replace file
                      </button>
                      <span className="text-slate-600">•</span>
                      <button
                        type="button"
                        onClick={removeFile}
                        className="text-xs font-semibold text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {validationError && (
                <ErrorBanner
                  title="Invalid resume input"
                  message={validationError}
                  onDismiss={() => setValidationError(null)}
                  className="mt-3"
                />
              )}

              <div className="mt-3 flex items-center justify-between gap-2 text-[12px] text-slate-400">
                <span>
                  Tip: If PDF extraction returns empty text, upload DOCX or paste
                  resume text.
                </span>
                <button
                  type="button"
                  onClick={() => setShowResumeText((prev) => !prev)}
                  className="shrink-0 font-semibold text-[#05d686] hover:underline cursor-pointer"
                >
                  {showResumeText ? "Hide text input" : "Paste text"}
                </button>
              </div>

              {showResumeText && (
                <textarea
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  rows={4}
                  placeholder="Optional: paste plain-text resume content here..."
                  aria-label="Paste resume text"
                  className="mt-2.5 w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-3 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686] resize-y"
                />
              )}
            </div>

            {/* Target Job Selector / Description */}
            <div className="rounded-2xl bg-[#13151b]/70 border border-white/7 p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-sm font-semibold text-slate-200">
                  2. Compare Against a Job{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </span>
                <div
                  role="tablist"
                  aria-label="Job comparison mode"
                  className="inline-flex rounded-lg bg-[#1c1f26] border border-white/8 p-0.5 self-start sm:self-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={targetMode === "job"}
                    onClick={() => setTargetMode("job")}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      targetMode === "job"
                        ? "bg-[#05d686] text-[#0d1410]"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Published Job
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={targetMode === "custom"}
                    onClick={() => setTargetMode("custom")}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      targetMode === "custom"
                        ? "bg-[#05d686] text-[#0d1410]"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Paste Description
                  </button>
                </div>
              </div>

              {targetMode === "job" ? (
                <div className="space-y-2.5">
                  {jobsLoading ? (
                    <LoadingSpinner size="sm" label="Loading published jobs..." />
                  ) : jobsError ? (
                    <p className="text-xs text-amber-300">{jobsError}</p>
                  ) : publishedJobs.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No published jobs available right now. Switch to{" "}
                      <button
                        type="button"
                        onClick={() => setTargetMode("custom")}
                        className="text-[#05d686] hover:underline cursor-pointer"
                      >
                        Paste Description
                      </button>{" "}
                      to compare against any role.
                    </p>
                  ) : (
                    <>
                      <select
                        value={selectedJobId}
                        onChange={(e) => setSelectedJobId(e.target.value)}
                        aria-label="Select published job"
                        className="w-full rounded-xl bg-[#181a20] border border-white/10 px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
                      >
                        <option value="">General ATS check (no specific job)</option>
                        {publishedJobs.map((job) => (
                          <option key={job.id} value={job.id}>
                            {job.title} — {job.companyName} (
                            {EMPLOYMENT_TYPE_LABELS[job.employmentType]})
                          </option>
                        ))}
                      </select>

                      {selectedJob && (
                        <div className="flex items-start justify-between gap-3 rounded-xl bg-[#181a20] border border-white/7 px-3.5 py-2.5 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">
                              {selectedJob.title}
                            </p>
                            <p className="text-slate-400 truncate mt-0.5">
                              {selectedJob.companyName}
                              {selectedJob.location
                                ? ` · ${selectedJob.location}`
                                : ""}
                            </p>
                          </div>
                          <Link
                            href={`/jobs/${selectedJob.id}`}
                            className="shrink-0 font-semibold text-[#05d686] hover:underline"
                          >
                            View job
                          </Link>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <textarea
                  value={customJobDescription}
                  onChange={(e) => setCustomJobDescription(e.target.value)}
                  rows={4}
                  placeholder="Paste the job description or key requirements to compare keywords against your resume..."
                  aria-label="Job description"
                  className="w-full rounded-xl bg-[#181a20] border border-white/10 px-4 py-3 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686] resize-y"
                />
              )}
            </div>

            {apiError && (
              <div className="space-y-2">
                <ErrorBanner
                  title={
                    apiError.status === 401
                      ? "Authentication required"
                      : apiError.status === 404
                      ? "Backend endpoint unavailable"
                      : "Upload or analysis failed"
                  }
                  message={apiError.message}
                  onRetry={() => void handleCheckATS()}
                  onDismiss={() => setApiError(null)}
                />
                {apiError.status === 401 && !user && (
                  <p className="text-xs text-slate-400 px-1">
                    <Link
                      href="/login"
                      className="text-[#05d686] font-semibold hover:underline"
                    >
                      Sign in
                    </Link>{" "}
                    or{" "}
                    <Link
                      href="/signup"
                      className="text-[#05d686] font-semibold hover:underline"
                    >
                      create a Candidate account
                    </Link>{" "}
                    to upload resumes privately.
                  </p>
                )}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="button"
              onClick={() => void handleCheckATS()}
              disabled={isAnalyzing}
              className="w-full bg-[#05d686] hover:bg-[#04be77] active:bg-[#03a869] text-[#0d1410] font-bold py-3.5 px-6 rounded-xl text-xs sm:text-sm tracking-wider uppercase shadow-[0_0_25px_rgba(5,214,134,0.22)] hover:shadow-[0_0_35px_rgba(5,214,134,0.35)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-4 w-4 text-[#0d1410]"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Uploading &amp; Analyzing...
                </>
              ) : (
                "CHECK ATS SCORE"
              )}
            </button>
          </div>

          {/* Right Column: Info Cards */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="bg-[#1c1f26] rounded-2xl border border-white/[0.07] p-6 sm:p-7 shadow-lg">
              <h2 className="text-base font-bold text-white mb-3.5">
                What You&apos;ll Get
              </h2>
              <ul className="space-y-2.5">
                {[
                  "Overall ATS-style score and grade",
                  "Section-by-section scoring breakdown",
                  "ATS risks and why they matter",
                  "Missing keyword suggestions for your target role",
                  "Ready-to-use rewrite recommendations",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-start text-xs sm:text-[13px] text-slate-300 leading-relaxed"
                  >
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#05d686] mr-2.5 mt-1.5 shrink-0 shadow-[0_0_6px_rgba(5,214,134,0.6)]" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#1c1f26] rounded-2xl border border-white/[0.07] p-6 sm:p-7 shadow-lg">
              <h2 className="text-base font-bold text-white mb-2.5">
                Private Storage &amp; RBAC
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed font-normal">
                Resumes are validated on both client and server (PDF, DOCX, TXT up
                to {MAX_RESUME_SIZE_MB} MB), stored outside public web paths, and
                only accessible to the owning candidate and authorized HR/Admin
                reviewers.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/jobs"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#13151b] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#05d686]/40 hover:text-[#05d686]"
                >
                  <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Browse Jobs</span>
                </Link>
                {user?.role === "CANDIDATE" && (
                  <Link
                    href="/dashboard/candidate"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#05d686]/25 bg-[#05d686]/10 px-3 py-1.5 text-xs font-medium text-[#05d686] hover:bg-[#05d686]/20"
                  >
                    <span>Manage Saved Resumes</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Real Backend Response Area */}
        {(savedResume || analysis) && (
          <div className="mt-10 pt-8 border-t border-white/8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#05d686]/10 text-[#05d686] flex items-center justify-center border border-[#05d686]/25">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {analysis ? "ATS Audit Results" : "Resume Uploaded Privately"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {savedResume?.originalFilename ??
                      selectedFile?.name ??
                      "Pasted resume text"}
                    {analysis?.checkpointCount
                      ? ` • Scanned across ${analysis.checkpointCount} checkpoints`
                      : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetResults}
                className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Clear result
              </button>
            </div>

            {statusMessage && (
              <div className="rounded-xl border border-[#05d686]/25 bg-[#05d686]/10 px-4 py-3 text-xs sm:text-sm text-[#05d686] flex flex-wrap items-center justify-between gap-2">
                <span>{statusMessage}</span>
                {analysis?.provider && (
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#13151b] border border-[#05d686]/30 text-slate-200">
                    {analysis.provider === "gemini"
                      ? `Gemini (${analysis.model ?? "gemini-2.5-flash"})`
                      : "Heuristic Fallback"}
                  </span>
                )}
              </div>
            )}

            {analysis?.fallbackReason && (
              <p className="text-xs text-amber-300/90 px-1">
                Note: {analysis.fallbackReason}
              </p>
            )}

            {savedResume && !analysis && (
              <div className="rounded-2xl bg-[#13151b] border border-white/8 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge status="published" label="Stored Privately" />
                    <span className="text-xs text-slate-400">
                      {formatFileSize(savedResume.fileSizeBytes)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-white">
                    {savedResume.originalFilename}
                  </p>
                </div>
                {user?.role === "CANDIDATE" && (
                  <Link
                    href="/dashboard/candidate"
                    className="inline-flex items-center justify-center rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs font-semibold text-[#0d1410]"
                  >
                    Open Candidate Dashboard
                  </Link>
                )}
              </div>
            )}

            {analysis && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-[#13151b] border border-white/8 rounded-2xl p-5 text-center">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Overall ATS Score
                    </span>
                    <div
                      className={`mt-2 text-3xl font-extrabold ${
                        getScoreColor(analysis.overallScore).text
                      }`}
                    >
                      {analysis.overallScore}
                      <span className="text-lg text-slate-500 font-normal">
                        /100
                      </span>
                    </div>
                    {analysis.grade && (
                      <span className="inline-block mt-1 text-xs font-medium text-[#05d686] bg-[#05d686]/10 border border-[#05d686]/20 px-2.5 py-0.5 rounded-full">
                        {analysis.grade}
                      </span>
                    )}
                  </div>

                  {(analysis.sections ?? []).map((section) => {
                    const colors = getScoreColor(section.score);
                    return (
                      <div
                        key={section.name}
                        className="bg-[#1c1f26] border border-white/[0.07] rounded-2xl p-5"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-2">
                          <span>{section.name}</span>
                          <span className={`${colors.text} font-bold`}>
                            {section.score}%
                          </span>
                        </div>
                        <div className="w-full bg-[#13151b] h-2 rounded-full overflow-hidden">
                          <div
                            className={`${colors.bar} h-2 rounded-full`}
                            style={{
                              width: `${Math.min(100, Math.max(0, section.score))}%`,
                            }}
                          />
                        </div>
                        {section.note && (
                          <p className="text-[11px] text-slate-400 mt-2">
                            {section.note}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(analysis.passedChecks?.length ?? 0) > 0 && (
                    <div className="bg-[#13151b] border border-[#05d686]/20 rounded-2xl p-5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#05d686] mb-2 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        What Passed ATS Checks
                      </h4>
                      <ul className="text-xs text-slate-300 space-y-1.5">
                        {analysis.passedChecks!.map((check) => (
                          <li key={check}>• {check}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {((analysis.missingKeywords?.length ?? 0) > 0 ||
                    (analysis.risks?.length ?? 0) > 0 ||
                    (analysis.recommendations?.length ?? 0) > 0) && (
                    <div className="bg-[#13151b] border border-amber-500/20 rounded-2xl p-5 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                        Gaps &amp; Recommendations
                      </h4>

                      {(analysis.missingKeywords?.length ?? 0) > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {analysis.missingKeywords!.map((kw) => (
                            <span
                              key={kw}
                              className="text-[11px] bg-[#1c1f26] border border-amber-400/30 text-amber-300 px-2.5 py-0.5 rounded-md font-medium"
                            >
                              + {kw}
                            </span>
                          ))}
                        </div>
                      )}

                      {(analysis.risks?.length ?? 0) > 0 && (
                        <ul className="text-xs text-slate-300 space-y-1">
                          {analysis.risks!.map((risk) => (
                            <li key={risk}>• {risk}</li>
                          ))}
                        </ul>
                      )}

                      {(analysis.recommendations?.length ?? 0) > 0 && (
                        <ul className="text-xs text-slate-300 space-y-1">
                          {analysis.recommendations!.map((rec) => (
                            <li key={rec}>→ {rec}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
