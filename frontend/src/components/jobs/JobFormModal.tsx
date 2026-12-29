"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  createJob,
  EMPLOYMENT_TYPE_OPTIONS,
  updateJob,
  type EmploymentType,
  type Job,
} from "@/lib/jobs";
import { ErrorBanner } from "@/components/ui";

export interface KnownCompanyOption {
  id: string;
  name: string;
}

export interface JobFormModalProps {
  mode: "create" | "edit";
  initialJob?: Job | null;
  isAdmin: boolean;
  defaultCompanyId?: string | null;
  knownCompanies: KnownCompanyOption[];
  onClose: () => void;
  onSaved: (job: Job) => void;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function JobFormModal({
  mode,
  initialJob,
  isAdmin,
  defaultCompanyId,
  knownCompanies,
  onClose,
  onSaved,
}: JobFormModalProps) {
  const [title, setTitle] = useState(initialJob?.title ?? "");
  const [companyId, setCompanyId] = useState(
    initialJob?.companyId ?? defaultCompanyId ?? knownCompanies[0]?.id ?? ""
  );
  const [department, setDepartment] = useState(initialJob?.department ?? "");
  const [location, setLocation] = useState(initialJob?.location ?? "");
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    initialJob?.employmentType ?? "FULL_TIME"
  );
  const [initialStatus, setInitialStatus] = useState<"draft" | "published">(
    "draft"
  );
  const [salaryMin, setSalaryMin] = useState(
    initialJob?.salaryMin != null ? String(initialJob.salaryMin) : ""
  );
  const [salaryMax, setSalaryMax] = useState(
    initialJob?.salaryMax != null ? String(initialJob.salaryMax) : ""
  );
  const [currency, setCurrency] = useState(initialJob?.currency ?? "USD");
  const [description, setDescription] = useState(initialJob?.description ?? "");
  const [requirementsText, setRequirementsText] = useState(
    initialJob?.requirements.join("\n") ?? ""
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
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
  }, [onClose, submitting]);

  const parsedRequirements = requirementsText
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3) {
      setError("Job title must be at least 3 characters.");
      return;
    }

    const trimmedDesc = description.trim();
    if (trimmedDesc.length < 20) {
      setError("Job description must be at least 20 characters.");
      return;
    }

    const trimmedCurrency = currency.trim().toUpperCase();
    if (trimmedCurrency.length !== 3) {
      setError("Currency must be a 3-letter ISO code (e.g. USD, INR, EUR).");
      return;
    }

    const minVal = salaryMin.trim() === "" ? null : Number(salaryMin);
    const maxVal = salaryMax.trim() === "" ? null : Number(salaryMax);
    if (minVal !== null && (!Number.isInteger(minVal) || minVal < 0)) {
      setError("Minimum salary must be a non-negative whole number.");
      return;
    }
    if (maxVal !== null && (!Number.isInteger(maxVal) || maxVal < 0)) {
      setError("Maximum salary must be a non-negative whole number.");
      return;
    }
    if (minVal !== null && maxVal !== null && maxVal < minVal) {
      setError("Maximum salary must be greater than or equal to minimum salary.");
      return;
    }

    if (mode === "create" && isAdmin) {
      const trimmedCompany = companyId.trim();
      if (!trimmedCompany || !UUID_REGEX.test(trimmedCompany)) {
        setError("Please select or enter a valid Company UUID.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === "create") {
        const { job } = await createJob({
          companyId: isAdmin ? companyId.trim() : undefined,
          title: trimmedTitle,
          department: department.trim() || null,
          location: location.trim() || null,
          employmentType,
          status: initialStatus,
          salaryMin: minVal,
          salaryMax: maxVal,
          currency: trimmedCurrency,
          description: trimmedDesc,
          requirements: parsedRequirements,
        });
        onSaved(job);
      } else if (initialJob) {
        const { job } = await updateJob(initialJob.id, {
          title: trimmedTitle,
          department: department.trim() || null,
          location: location.trim() || null,
          employmentType,
          salaryMin: minVal,
          salaryMax: maxVal,
          currency: trimmedCurrency,
          description: trimmedDesc,
          requirements: parsedRequirements,
        });
        onSaved(job);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to save job. Please check your connection and try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-form-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={() => {
          if (!submitting) onClose();
        }}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#181a20] border border-white/10 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-white/7 bg-[#181a20] px-6 py-4">
          <div>
            <h2
              id="job-form-modal-title"
              className="text-lg font-bold text-white"
            >
              {mode === "create" ? "Create New Job" : "Edit Job Posting"}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {mode === "create"
                ? "Save as a draft or publish immediately to the public job board."
                : "Update job details. Use status controls on the table to publish, close, or archive."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/6 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <ErrorBanner
              title="Validation or save error"
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          <div>
            <label
              htmlFor="job-title"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Job Title *
            </label>
            <input
              id="job-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Senior Full-Stack Engineer"
              maxLength={200}
              required
              className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
            />
          </div>

          {mode === "create" && isAdmin && (
            <div className="space-y-2">
              <label
                htmlFor="job-company-id"
                className="block text-xs font-semibold text-slate-300"
              >
                Company *
              </label>
              {knownCompanies.length > 0 && (
                <select
                  aria-label="Select existing company"
                  value={
                    knownCompanies.some((c) => c.id === companyId) ? companyId : ""
                  }
                  onChange={(e) => {
                    if (e.target.value) setCompanyId(e.target.value);
                  }}
                  className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
                >
                  <option value="">Choose a company or enter UUID below</option>
                  {knownCompanies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.id.slice(0, 8)}…)
                    </option>
                  ))}
                </select>
              )}
              <input
                id="job-company-id"
                type="text"
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                placeholder="Company UUID (e.g. 20000000-0000-4000-8000-000000000001)"
                required
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2 text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="job-department"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Department
              </label>
              <input
                id="job-department"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Engineering"
                maxLength={120}
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>

            <div>
              <label
                htmlFor="job-location"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Location
              </label>
              <input
                id="job-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Remote / Austin, TX"
                maxLength={160}
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="job-type"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Employment Type
              </label>
              <select
                id="job-type"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
              >
                {EMPLOYMENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {mode === "create" && (
              <div>
                <label
                  htmlFor="job-initial-status"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Initial Status
                </label>
                <select
                  id="job-initial-status"
                  value={initialStatus}
                  onChange={(e) =>
                    setInitialStatus(e.target.value as "draft" | "published")
                  }
                  className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
                >
                  <option value="draft">Draft (hidden from candidates)</option>
                  <option value="published">Published (visible on /jobs)</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="job-salary-min"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Salary Min
              </label>
              <input
                id="job-salary-min"
                type="number"
                min={0}
                step={1000}
                value={salaryMin}
                onChange={(e) => setSalaryMin(e.target.value)}
                placeholder="90000"
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>

            <div>
              <label
                htmlFor="job-salary-max"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Salary Max
              </label>
              <input
                id="job-salary-max"
                type="number"
                min={0}
                step={1000}
                value={salaryMax}
                onChange={(e) => setSalaryMax(e.target.value)}
                placeholder="130000"
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>

            <div>
              <label
                htmlFor="job-currency"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Currency
              </label>
              <input
                id="job-currency"
                type="text"
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                placeholder="USD"
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm uppercase text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="job-description"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Description * (min 20 characters)
            </label>
            <textarea
              id="job-description"
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline the role responsibilities, team context, and what success looks like..."
              required
              className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686] resize-y"
            />
          </div>

          <div>
            <label
              htmlFor="job-requirements"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Requirements (one per line or comma-separated)
            </label>
            <textarea
              id="job-requirements"
              rows={3}
              value={requirementsText}
              onChange={(e) => setRequirementsText(e.target.value)}
              placeholder={"TypeScript\nNext.js\nPostgreSQL"}
              className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686] resize-y"
            />
            {parsedRequirements.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {parsedRequirements.map((req, idx) => (
                  <span
                    key={`${req}-${idx}`}
                    className="rounded-md bg-[#1c1f26] border border-white/8 px-2 py-0.5 text-[11px] text-slate-300"
                  >
                    {req}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/7">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#05d686] hover:bg-[#04be77] px-5 py-2.5 text-sm font-bold text-[#0d1410] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting
                ? mode === "create"
                  ? "Creating..."
                  : "Saving..."
                : mode === "create"
                ? "Create Job"
                : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
