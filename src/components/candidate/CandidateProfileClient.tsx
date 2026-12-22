"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  downloadResume,
  formatFileSize,
  getCandidateProfile,
  MAX_RESUME_SIZE_MB,
  updateCandidateProfile,
  uploadResume,
  validateResumeFile,
  type ResumeMetadata,
} from "@/lib/candidate";
import { formatJobDate } from "@/lib/jobs";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  StatusBadge,
} from "@/components/ui";

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export default function CandidateProfileClient() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const pendingJobId = searchParams?.get("applyJob") ?? "";

  const [headline, setHeadline] = useState("");
  const [location, setLocation] = useState("");
  const [yearsExperience, setYearsExperience] = useState("0");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");

  const [resumes, setResumes] = useState<ResumeMetadata[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [backendUnavailable, setBackendUnavailable] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeNotice, setResumeNotice] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [reloadTick, setReloadTick] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setLoading(true);
      setLoadError(null);
      setBackendUnavailable(false);
      try {
        const data = await getCandidateProfile();
        if (!active) return;
        if (data.profile) {
          setHeadline(data.profile.headline ?? "");
          setLocation(data.profile.location ?? "");
          setYearsExperience(String(data.profile.yearsExperience ?? 0));
          setPortfolioUrl(data.profile.portfolioUrl ?? "");
          setSummary(data.profile.summary ?? "");
          setSkills(Array.isArray(data.profile.skills) ? data.profile.skills : []);
        }
        setResumes(Array.isArray(data.resumes) ? data.resumes : []);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) {
          setBackendUnavailable(true);
          setLoadError(
            "Candidate profile API (GET /api/candidate/profile) is not implemented on the backend yet (Task 2.2 backend)."
          );
        } else if (err instanceof ApiError) {
          setLoadError(err.message);
        } else {
          setLoadError(
            "Unable to reach the backend server. Ensure the Express API is running."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadProfile();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const addSkill = (rawValue: string) => {
    const additions = rawValue
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (additions.length === 0) return;

    setSkills((prev) => {
      const next = [...prev];
      for (const item of additions) {
        if (!next.some((existing) => existing.toLowerCase() === item.toLowerCase())) {
          next.push(item);
        }
      }
      return next;
    });
    setSkillInput("");
  };

  const removeSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((item) => item !== skillToRemove));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileNotice(null);

    const parsedYears = Number(yearsExperience);
    if (!Number.isInteger(parsedYears) || parsedYears < 0 || parsedYears > 70) {
      setProfileError("Years of experience must be a whole number between 0 and 70.");
      return;
    }

    const trimmedPortfolio = portfolioUrl.trim();
    if (trimmedPortfolio && !isValidHttpUrl(trimmedPortfolio)) {
      setProfileError(
        "Portfolio URL must start with http:// or https:// (e.g. https://github.com/you)."
      );
      return;
    }

    // Flush any unsaved text typed into the skill input box
    const mergedSkills = [...skills];
    for (const part of skillInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)) {
      if (!mergedSkills.some((s) => s.toLowerCase() === part.toLowerCase())) {
        mergedSkills.push(part);
      }
    }

    setSavingProfile(true);
    try {
      const data = await updateCandidateProfile({
        headline: headline.trim() || null,
        location: location.trim() || null,
        yearsExperience: parsedYears,
        skills: mergedSkills,
        portfolioUrl: trimmedPortfolio || null,
        summary: summary.trim() || null,
      });

      setSkills(mergedSkills);
      setSkillInput("");
      if (data.profile) {
        setHeadline(data.profile.headline ?? headline.trim());
        setLocation(data.profile.location ?? location.trim());
        setYearsExperience(
          String(data.profile.yearsExperience ?? parsedYears)
        );
        setPortfolioUrl(data.profile.portfolioUrl ?? trimmedPortfolio);
        setSummary(data.profile.summary ?? summary.trim());
        if (Array.isArray(data.profile.skills)) {
          setSkills(data.profile.skills);
        }
      }
      if (Array.isArray(data.resumes)) {
        setResumes(data.resumes);
      }
      setBackendUnavailable(false);
      setProfileNotice("Candidate profile saved.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setProfileError(
          "Profile save endpoint (PUT /api/candidate/profile) is not implemented on the backend yet (Task 2.2 backend)."
        );
      } else if (err instanceof ApiError) {
        setProfileError(err.message);
      } else {
        setProfileError("Unable to save profile. Please try again.");
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResumeFile = async (file: File) => {
    setResumeError(null);
    setResumeNotice(null);

    const validationErr = validateResumeFile(file);
    if (validationErr) {
      setResumeError(validationErr);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setUploadingResume(true);
    try {
      const data = await uploadResume(file);
      if (data.resume) {
        setResumes((prev) => [
          data.resume!,
          ...prev.filter((r) => r.id !== data.resume!.id),
        ]);
      }
      setResumeNotice(
        data.message ?? `"${file.name}" uploaded to private storage.`
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setResumeError(
          "Resume upload endpoint (POST /api/resumes/upload) is not implemented on the backend yet (Task 2.2 backend)."
        );
      } else if (err instanceof ApiError) {
        setResumeError(err.message);
      } else {
        setResumeError("Unable to upload resume. Please try again.");
      }
    } finally {
      setUploadingResume(false);
    }
  };

  const handleDownload = async (resume: ResumeMetadata) => {
    setDownloadingId(resume.id);
    setResumeError(null);
    try {
      await downloadResume(resume.id, resume.originalFilename);
    } catch (err) {
      if (err instanceof ApiError) {
        setResumeError(err.message);
      } else {
        setResumeError("Failed to download resume file.");
      }
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header strip */}
      <section className="rounded-2xl bg-[#181a20] border border-white/8 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#05d686]/12 border border-[#05d686]/25 text-[#05d686]">
            <UserRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              {user?.fullName ?? "Candidate Workspace"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Keep your profile and private resumes ready for upcoming job
              applications.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1c1f26] px-4 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:border-[#05d686]/40"
          >
            <Briefcase className="h-4 w-4" aria-hidden="true" />
            <span>Browse Jobs</span>
          </Link>
          <Link
            href={pendingJobId ? `/?jobId=${encodeURIComponent(pendingJobId)}` : "/"}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0d1410]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>ATS Checker</span>
          </Link>
        </div>
      </section>

      {pendingJobId && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs sm:text-sm text-sky-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            Ready to apply for job{" "}
            <code className="font-mono text-sky-100">{pendingJobId.slice(0, 8)}…</code>
            ? Make sure your profile and resume are up to date — full application
            submission arrives in Task 2.3.
          </span>
          <Link
            href={`/jobs/${encodeURIComponent(pendingJobId)}`}
            className="font-semibold text-sky-100 underline"
          >
            View job
          </Link>
        </div>
      )}

      {loadError && (
        <ErrorBanner
          title={
            backendUnavailable
              ? "Task 2.2 backend pending"
              : "Could not load candidate profile"
          }
          message={loadError}
          onRetry={() => setReloadTick((n) => n + 1)}
        />
      )}

      {loading ? (
        <LoadingSpinner
          size="lg"
          label="Loading candidate profile and resumes..."
          centered
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Candidate Profile Form */}
          <section className="lg:col-span-7 rounded-2xl bg-[#181a20] border border-white/8 p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-white/7 pb-4">
              <div>
                <h3 className="text-base font-bold text-white">Candidate Profile</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Shared only with hiring teams for jobs you apply to.
                </p>
              </div>
              <StatusBadge status="candidate" label="Private" />
            </div>

            {profileNotice && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-xl border border-[#05d686]/30 bg-[#05d686]/10 px-4 py-2.5 text-xs sm:text-sm text-[#05d686]"
              >
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {profileNotice}
                </span>
                <button
                  type="button"
                  onClick={() => setProfileNotice(null)}
                  className="text-xs hover:underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {profileError && (
              <ErrorBanner
                title="Could not save profile"
                message={profileError}
                onDismiss={() => setProfileError(null)}
              />
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label
                  htmlFor="profile-headline"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Professional Headline
                </label>
                <input
                  id="profile-headline"
                  type="text"
                  maxLength={200}
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Full-Stack TypeScript Engineer"
                  className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profile-location"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    Location
                  </label>
                  <input
                    id="profile-location"
                    type="text"
                    maxLength={160}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Remote / Bengaluru, IN"
                    className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-experience"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    Years of Experience
                  </label>
                  <input
                    id="profile-experience"
                    type="number"
                    min={0}
                    max={70}
                    step={1}
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#05d686]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-portfolio"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Portfolio / LinkedIn / GitHub URL
                </label>
                <input
                  id="profile-portfolio"
                  type="url"
                  maxLength={255}
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://github.com/your-handle"
                  className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-skill-input"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Skills
                </label>
                <div className="flex gap-2">
                  <input
                    id="profile-skill-input"
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addSkill(skillInput);
                      }
                    }}
                    placeholder="Type a skill and press Enter (e.g. React, Node.js)"
                    className="flex-1 rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
                  />
                  <button
                    type="button"
                    onClick={() => addSkill(skillInput)}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#1c1f26] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-[#05d686]/40 hover:text-white cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>

                {skills.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1 rounded-full bg-[#05d686]/12 border border-[#05d686]/25 px-2.5 py-1 text-xs font-medium text-[#05d686]"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => removeSkill(skill)}
                          aria-label={`Remove ${skill}`}
                          className="rounded-full p-0.5 hover:bg-[#05d686]/20 cursor-pointer"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-summary"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Summary
                </label>
                <textarea
                  id="profile-summary"
                  rows={4}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Briefly summarize your experience, strengths, and target roles..."
                  className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686] resize-y"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#05d686] hover:bg-[#04be77] px-5 py-2.5 text-sm font-bold text-[#0d1410] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{savingProfile ? "Saving..." : "Save Profile"}</span>
                </button>
              </div>
            </form>
          </section>

          {/* Resume Management Section */}
          <section className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-[#181a20] border border-white/8 p-6 space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-white/7 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white">Saved Resumes</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Stored outside public paths · Protected by RBAC
                  </p>
                </div>
                <ShieldCheck
                  className="h-5 w-5 shrink-0 text-[#05d686]"
                  aria-hidden="true"
                />
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleResumeFile(file);
                }}
              />

              <div
                onDragEnter={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleResumeFile(file);
                }}
                onClick={() => {
                  if (!uploadingResume) fileInputRef.current?.click();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !uploadingResume) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                aria-label="Upload new resume"
                className={`rounded-xl border-2 border-dashed p-5 text-center transition-all cursor-pointer ${
                  dragActive
                    ? "border-[#05d686] bg-[#05d686]/10"
                    : "border-[#2b2f3a] bg-[#13151b]/80 hover:border-[#05d686]/60"
                }`}
              >
                {uploadingResume ? (
                  <LoadingSpinner
                    size="md"
                    label="Uploading securely..."
                    centered
                  />
                ) : (
                  <>
                    <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#05d686]/10 text-[#05d686] border border-[#05d686]/20">
                      <Upload className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-white">
                      Upload a new resume
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      PDF, DOCX, or TXT · Max {MAX_RESUME_SIZE_MB} MB
                    </p>
                  </>
                )}
              </div>

              {resumeNotice && (
                <div
                  role="status"
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#05d686]/30 bg-[#05d686]/10 px-3.5 py-2.5 text-xs text-[#05d686]"
                >
                  <span>{resumeNotice}</span>
                  <button
                    type="button"
                    onClick={() => setResumeNotice(null)}
                    className="hover:underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {resumeError && (
                <ErrorBanner
                  title="Resume action failed"
                  message={resumeError}
                  onDismiss={() => setResumeError(null)}
                />
              )}

              {resumes.length === 0 ? (
                <EmptyState
                  icon={<FileText className="h-5 w-5" aria-hidden="true" />}
                  title="No resumes saved yet"
                  description="Upload a PDF, DOCX, or TXT resume above to store it securely for job applications."
                  className="py-8"
                />
              ) : (
                <ul className="space-y-2.5">
                  {resumes.map((resume) => (
                    <li
                      key={resume.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#1c1f26] border border-white/7 px-3.5 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#05d686]/10 text-[#05d686]">
                          <FileText className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white">
                            {resume.originalFilename}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatFileSize(resume.fileSizeBytes)} ·{" "}
                            {formatJobDate(resume.uploadedAt)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={downloadingId === resume.id}
                        onClick={() => void handleDownload(resume)}
                        aria-label={`Download ${resume.originalFilename}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#13151b] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#05d686]/40 hover:text-[#05d686] disabled:opacity-50 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {downloadingId === resume.id ? "..." : "Download"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl bg-[#181a20] border border-white/8 p-5 space-y-2">
              <h3 className="text-sm font-bold text-white">My Applications</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Live application submission and stage tracking (
                <span className="text-slate-300">
                  Applied → Screening → Interview → Selected → Offered
                </span>
                ) will appear here in Task 2.3.
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
