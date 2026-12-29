"use client";

import React, { useEffect, useState } from "react";
import { Eye, FileSignature, RefreshCw, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  createOffer,
  formatCompensation,
  formatOfferDate,
  OFFER_TEMPLATES,
  renderOfferTemplate,
  updateOfferStatus,
  type OfferRecord,
  type OfferTemplateId,
} from "@/lib/offers";
import { ErrorBanner } from "@/components/ui";

export interface OfferFormModalProps {
  onClose: () => void;
  onCreated: (offer: OfferRecord, issuedImmediately: boolean) => void;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OfferFormModal({
  onClose,
  onCreated,
}: OfferFormModalProps) {
  const [applicationId, setApplicationId] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [companyName, setCompanyName] = useState("Qveto Systems Inc.");
  const [templateName, setTemplateName] =
    useState<OfferTemplateId>("standard_offer_v1");
  const [salaryAmount, setSalaryAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [startDate, setStartDate] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [letterBody, setLetterBody] = useState(() =>
    renderOfferTemplate("standard_offer_v1", { companyName: "Qveto Systems Inc." })
  );
  const [issueImmediately, setIssueImmediately] = useState(false);
  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");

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

  const parsedSalary =
    salaryAmount.trim() === "" ? null : Number(salaryAmount);

  const regenerateTemplate = (nextTemplate: OfferTemplateId = templateName) => {
    setLetterBody(
      renderOfferTemplate(nextTemplate, {
        candidateName,
        jobTitle,
        companyName,
        salaryAmount:
          parsedSalary && Number.isFinite(parsedSalary) ? parsedSalary : null,
        currency,
        startDate: startDate || null,
        expiresAt: expiresAt || null,
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedAppId = applicationId.trim();
    if (!UUID_REGEX.test(trimmedAppId)) {
      setError("Please enter a valid Application UUID.");
      return;
    }

    if (
      parsedSalary === null ||
      !Number.isInteger(parsedSalary) ||
      parsedSalary <= 0
    ) {
      setError("Salary amount must be a positive whole number.");
      return;
    }

    const trimmedCurrency = currency.trim().toUpperCase();
    if (trimmedCurrency.length !== 3) {
      setError("Currency must be a 3-letter ISO code (e.g. USD, INR, EUR).");
      return;
    }

    const trimmedBody = letterBody.trim();
    if (trimmedBody.length < 30) {
      setError("Offer letter body must be at least 30 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const { offer } = await createOffer({
        applicationId: trimmedAppId,
        templateName,
        salaryAmount: parsedSalary,
        currency: trimmedCurrency,
        startDate: startDate || null,
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59Z`).toISOString() : null,
        letterBody: trimmedBody,
      });

      if (issueImmediately) {
        const { offer: issued } = await updateOfferStatus(offer.id, "issued");
        onCreated(issued, true);
      } else {
        onCreated(offer, false);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(
          "Unable to reach /api/offers. Make sure the backend Task 3.3 endpoints are running."
        );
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
      aria-labelledby="offer-form-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={() => {
          if (!submitting) onClose();
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#181a20] border border-white/10 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-white/7 bg-[#181a20] px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#05d686]/12 border border-[#05d686]/25 text-[#05d686]">
              <FileSignature className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="offer-form-modal-title"
                className="truncate text-lg font-bold text-white"
              >
                Draft Offer Letter
              </h2>
              <p className="text-xs text-slate-400">
                Choose a template, customize compensation &amp; terms, and save as draft or issue immediately.
              </p>
            </div>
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
              title="Could not create offer"
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          {/* Application ID + Template */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="offer-application-id"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Application ID (UUID) *
              </label>
              <input
                id="offer-application-id"
                type="text"
                value={applicationId}
                onChange={(e) => setApplicationId(e.target.value)}
                placeholder="e.g. 70000000-0000-4000-8000-000000000002"
                required
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>

            <div>
              <label
                htmlFor="offer-template"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Offer Template
              </label>
              <select
                id="offer-template"
                value={templateName}
                onChange={(e) => {
                  const next = e.target.value as OfferTemplateId;
                  setTemplateName(next);
                  regenerateTemplate(next);
                }}
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
              >
                {OFFER_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional template merge helpers */}
          <div className="rounded-xl border border-white/7 bg-[#13151b]/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Template Merge Fields (for auto-fill)
              </p>
              <button
                type="button"
                onClick={() => regenerateTemplate()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#05d686]/30 bg-[#05d686]/10 px-2.5 py-1 text-[11px] font-medium text-[#05d686] hover:bg-[#05d686]/20 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Apply to letter</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                placeholder="Candidate name"
                aria-label="Candidate name for template"
                className="rounded-lg bg-[#181a20] border border-white/8 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Role title"
                aria-label="Job title for template"
                className="rounded-lg bg-[#181a20] border border-white/8 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Company name"
                aria-label="Company name for template"
                className="rounded-lg bg-[#181a20] border border-white/8 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>
          </div>

          {/* Compensation & Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="offer-salary"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Compensation Amount *
              </label>
              <input
                id="offer-salary"
                type="number"
                min={1}
                step={500}
                value={salaryAmount}
                onChange={(e) => setSalaryAmount(e.target.value)}
                placeholder="145000"
                required
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>

            <div>
              <label
                htmlFor="offer-currency"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Currency *
              </label>
              <input
                id="offer-currency"
                type="text"
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                placeholder="USD"
                required
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-sm uppercase text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686]"
              />
            </div>

            <div>
              <label
                htmlFor="offer-start-date"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Start Date
              </label>
              <input
                id="offer-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label
                htmlFor="offer-expires-at"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Offer Expiration Date
              </label>
              <input
                id="offer-expires-at"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-3.5 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-[#05d686]"
              />
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-white/8 bg-[#13151b] px-4 py-2.5 text-xs text-slate-200 cursor-pointer select-none hover:border-[#05d686]/35">
              <input
                type="checkbox"
                checked={issueImmediately}
                onChange={(e) => setIssueImmediately(e.target.checked)}
                className="h-4 w-4 rounded accent-[#05d686]"
              />
              <span>Issue offer immediately after saving</span>
            </label>
          </div>

          {/* Letter Body with Write / Preview Toggle */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="offer-letter-body"
                className="text-xs font-semibold text-slate-300"
              >
                Offer Letter Body *
              </label>
              <div className="inline-flex rounded-lg border border-white/8 bg-[#13151b] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab("edit")}
                  className={`rounded-md px-3 py-1 font-medium transition-colors cursor-pointer ${
                    activeTab === "edit"
                      ? "bg-[#1c1f26] text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("preview")}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-medium transition-colors cursor-pointer ${
                    activeTab === "preview"
                      ? "bg-[#05d686]/15 text-[#05d686]"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Eye className="h-3 w-3" aria-hidden="true" />
                  <span>Preview</span>
                </button>
              </div>
            </div>

            {activeTab === "edit" ? (
              <textarea
                id="offer-letter-body"
                rows={10}
                value={letterBody}
                onChange={(e) => setLetterBody(e.target.value)}
                required
                className="w-full rounded-xl bg-[#13151b] border border-white/8 px-4 py-3 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:outline-none focus:border-[#05d686] resize-y"
              />
            ) : (
              <div className="rounded-xl border border-white/10 bg-[#13151b] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/7 pb-3">
                  <div>
                    <p className="text-sm font-bold text-white">{companyName || "Company"}</p>
                    <p className="text-xs text-slate-400">
                      Formal Offer Letter · {jobTitle || "Open Position"}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-400">
                    {parsedSalary && parsedSalary > 0 && (
                      <p className="font-semibold text-[#05d686]">
                        {formatCompensation(parsedSalary, currency)}
                      </p>
                    )}
                    {startDate && <p>Starts {formatOfferDate(startDate)}</p>}
                  </div>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-200">
                  {letterBody || "Offer letter preview will appear here."}
                </pre>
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
                ? issueImmediately
                  ? "Creating & Issuing..."
                  : "Saving Draft..."
                : issueImmediately
                ? "Create & Issue Offer"
                : "Save Draft Offer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
