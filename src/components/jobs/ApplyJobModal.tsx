"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileText, Upload, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import { submitApplication } from "@/lib/applications";
import {
  formatFileSize,
  getCandidateProfile,
  uploadResume,
  validateResumeFile,
  type ResumeMetadata,
} from "@/lib/candidate";
import { ErrorBanner, LoadingSpinner } from "@/components/ui";

interface ApplyJobModalProps {
  jobId: string;
  jobTitle: string;
  companyName: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

export default function ApplyJobModal({
  jobId,
  jobTitle,
  companyName,
  onClose,
  onSubmitted,
}: ApplyJobModalProps) {
  const [resumes, setResumes] = useState<ResumeMetadata[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string>("");
  const [coverNote, setCoverNote] = useState("");
  const [loadingResumes, setLoadingResumes] = useState(true);

  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoadingResumes(true);
      try {
        const data = await getCandidateProfile();
        if (!active) return;
        const list = Array.isArray(data.resumes) ? data.resumes : [];
        setResumes(list);
        if (list[0]) {
          setSelectedResumeId(list[0].id);
        }
      } catch {
        // Allow applying even if profile resume fetch fails
      } finally {
        if (active) setLoadingResumes(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleUploadNew = async (file: File) => {
    const fileError = validateResumeFile(file);
    if (fileError) {
      setError(fileError);
      return;
    }

    setUploadingFile(true);
    setError(null);
    try {
      const res = await uploadResume(file, { jobId });
      if (res.resume) {
        setResumes((prev) => [res.resume!, ...prev]);
        setSelectedResumeId(res.resume.id);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to upload resume."
      );
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await submitApplication({
        jobId,
        resumeId: selectedResumeId || null,
        coverNote: coverNote.trim() || null,
      });
      setSubmitted(true);
      onSubmitted?.();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to submit application. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-title"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#181a20] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/7">
          <div>
            <h2 id="apply-modal-title" className="text-lg font-bold text-white">
              Apply for {jobTitle}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{companyName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {submitted ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#05d686]/15 border border-[#05d686]/30 text-[#05d686] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  Application Submitted
                </h3>
                <p className="text-sm text-slate-400 mt-1">
                  Your application for <strong>{jobTitle}</strong> is now in the{" "}
                  <span className="text-[#05d686] font-semibold">Applied</span>{" "}
                  stage.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  href="/dashboard/candidate"
                  className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-5 py-2.5 text-sm font-bold text-[#0d1410] transition-colors"
                >
                  Track in My Applications
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/10 bg-[#1c1f26] px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && <ErrorBanner message={error} />}

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Select Resume
                  </label>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.txt"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadNew(file);
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingFile}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#05d686] hover:underline cursor-pointer disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingFile ? "Uploading..." : "Upload New Resume"}
                    </button>
                  </div>
                </div>

                {loadingResumes ? (
                  <LoadingSpinner size="sm" label="Loading saved resumes..." />
                ) : resumes.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 bg-[#13151b] p-4 text-xs text-slate-400">
                    No saved resumes yet. Upload a PDF, DOCX, or TXT above (or
                    submit without one).
                  </div>
                ) : (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {resumes.map((res) => (
                      <label
                        key={res.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer transition-colors ${
                          selectedResumeId === res.id
                            ? "border-[#05d686]/60 bg-[#05d686]/10"
                            : "border-white/8 bg-[#13151b] hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="radio"
                            name="resumeId"
                            value={res.id}
                            checked={selectedResumeId === res.id}
                            onChange={() => setSelectedResumeId(res.id)}
                            className="accent-[#05d686]"
                          />
                          <FileText className="w-4 h-4 text-[#05d686] shrink-0" />
                          <span className="text-xs font-medium text-white truncate">
                            {res.originalFilename}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatFileSize(res.fileSizeBytes)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="cover-note"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2"
                >
                  Cover Note (Optional)
                </label>
                <textarea
                  id="cover-note"
                  rows={4}
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  maxLength={3000}
                  placeholder="Share why you're a strong fit for this role..."
                  className="w-full rounded-xl bg-[#13151b] border border-white/10 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/10 bg-[#1c1f26] px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingFile}
                  className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-5 py-2.5 text-sm font-bold text-[#0d1410] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? "Submitting..." : "Submit Application"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
