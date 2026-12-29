import { apiFetch } from "@/lib/api";

export type OfferStatus = "draft" | "issued" | "accepted" | "declined";

export type OnboardingTaskStatus = "pending" | "in_progress" | "completed";

export type OfferTemplateId =
  | "standard_offer_v1"
  | "executive_offer_v1"
  | "contractor_offer_v1"
  | "internship_offer_v1";

export interface OfferRecord {
  id: string;
  applicationId: string;
  jobId?: string | null;
  jobTitle?: string | null;
  companyId?: string | null;
  companyName?: string | null;
  candidateId?: string | null;
  candidateName?: string | null;
  candidateEmail?: string | null;
  issuedBy: string;
  issuedByName?: string | null;
  templateName: string;
  salaryAmount: number;
  currency: string;
  startDate: string | null;
  expiresAt: string | null;
  letterBody: string;
  status: OfferStatus;
  issuedAt: string | null;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OnboardingTask {
  id: string;
  offerId: string;
  candidateId: string;
  candidateName?: string | null;
  jobTitle?: string | null;
  assignedBy: string | null;
  assignedByName?: string | null;
  title: string;
  description: string | null;
  status: OnboardingTaskStatus;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OfferListResponse {
  offers: OfferRecord[];
}

export interface OnboardingListResponse {
  tasks: OnboardingTask[];
}

export interface OfferQueryParams {
  status?: OfferStatus | "";
  search?: string;
  scope?: "me" | "manage";
}

export interface OnboardingQueryParams {
  offerId?: string;
  status?: OnboardingTaskStatus | "";
  scope?: "me" | "manage";
}

export interface CreateOfferPayload {
  applicationId: string;
  templateName: string;
  salaryAmount: number;
  currency: string;
  startDate?: string | null;
  expiresAt?: string | null;
  letterBody: string;
}

export interface CreateOnboardingTaskPayload {
  offerId: string;
  candidateId?: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
}

export interface UpdateOnboardingTaskPayload {
  title?: string;
  description?: string | null;
  status?: OnboardingTaskStatus;
  dueDate?: string | null;
}

export interface OfferTemplate {
  id: OfferTemplateId;
  label: string;
  description: string;
  defaultCurrency: string;
}

export const OFFER_TEMPLATES: OfferTemplate[] = [
  {
    id: "standard_offer_v1",
    label: "Standard Full-Time Offer",
    description: "Balanced offer letter for salaried full-time roles.",
    defaultCurrency: "USD",
  },
  {
    id: "executive_offer_v1",
    label: "Leadership / Senior Offer",
    description: "Includes equity/bonus review and leadership scope language.",
    defaultCurrency: "USD",
  },
  {
    id: "contractor_offer_v1",
    label: "Fixed-Term Contract Offer",
    description: "Agreement summary for independent or fixed-term contractors.",
    defaultCurrency: "USD",
  },
  {
    id: "internship_offer_v1",
    label: "Internship Offer",
    description: "Structured offer for mentorship-backed internship cohorts.",
    defaultCurrency: "USD",
  },
];

export const OFFER_STATUS_OPTIONS: { value: OfferStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "issued", label: "Issued" },
  { value: "accepted", label: "Accepted" },
  { value: "declined", label: "Declined" },
];

export const ONBOARDING_STATUS_OPTIONS: {
  value: OnboardingTaskStatus;
  label: string;
}[] = [
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
];

export const DEFAULT_ONBOARDING_STARTERS: {
  title: string;
  description: string;
}[] = [
  {
    title: "Sign employment agreement & NDA",
    description: "Review and electronically execute the finalized offer documents.",
  },
  {
    title: "Submit identity & tax verification forms",
    description: "Upload required payroll and compliance onboarding paperwork.",
  },
  {
    title: "Complete IT & workspace provisioning",
    description: "Confirm hardware preferences and activate company SSO accounts.",
  },
  {
    title: "Attend Day 1 team orientation",
    description: "Meet your hiring manager, onboarding buddy, and engineering team.",
  },
];

export interface OfferTemplateContext {
  candidateName?: string;
  jobTitle?: string;
  companyName?: string;
  salaryAmount?: number | null;
  currency?: string;
  startDate?: string | null;
  expiresAt?: string | null;
}

export function formatCompensation(amount: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: (currency || "USD").toUpperCase(),
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency.toUpperCase()} ${amount.toLocaleString("en-US")}`;
  }
}

export function formatOfferDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function renderOfferTemplate(
  templateId: OfferTemplateId,
  ctx: OfferTemplateContext
): string {
  const candidate = ctx.candidateName?.trim() || "[Candidate Name]";
  const role = ctx.jobTitle?.trim() || "[Role Title]";
  const company = ctx.companyName?.trim() || "Qveto Systems Inc.";
  const pay =
    ctx.salaryAmount && ctx.salaryAmount > 0
      ? formatCompensation(ctx.salaryAmount, ctx.currency || "USD")
      : "[Compensation Amount]";
  const start = ctx.startDate ? formatOfferDate(ctx.startDate) : "[Start Date]";
  const expires = ctx.expiresAt
    ? formatOfferDate(ctx.expiresAt)
    : "[Expiration Date]";

  switch (templateId) {
    case "executive_offer_v1":
      return [
        `Dear ${candidate},`,
        "",
        `On behalf of the leadership team at ${company}, I am delighted to extend this formal offer for the position of ${role}.`,
        "",
        `Compensation & Terms:`,
        `• Base Compensation: ${pay} per year, paid on our standard payroll schedule`,
        `• Expected Start Date: ${start}`,
        `• Performance & Equity Review: Eligible during the annual leadership compensation cycle`,
        "",
        `Your strategic leadership will play a central role in shaping our roadmap and mentoring cross-functional teams. This offer remains open for review until ${expires}.`,
        "",
        `Please sign and respond directly in your ATS Qveto Candidate Dashboard to confirm acceptance.`,
        "",
        `Warm regards,`,
        `${company} Recruiting & Leadership`,
      ].join("\n");

    case "contractor_offer_v1":
      return [
        `Dear ${candidate},`,
        "",
        `${company} is pleased to offer you a fixed-term contract engagement as ${role}.`,
        "",
        `Engagement Summary:`,
        `• Contract Compensation: ${pay} (total or annualized rate per statement of work)`,
        `• Target Start Date: ${start}`,
        `• Response Deadline: ${expires}`,
        "",
        `Specific deliverables, invoicing cadence, and confidentiality provisions will be detailed in the accompanying Statement of Work.`,
        "",
        `Please accept or decline this offer via your ATS Qveto Candidate Dashboard.`,
        "",
        `Best regards,`,
        `${company} People Operations`,
      ].join("\n");

    case "internship_offer_v1":
      return [
        `Dear ${candidate},`,
        "",
        `Congratulations! ${company} is excited to invite you to join us as a ${role} intern.`,
        "",
        `Program Details:`,
        `• Stipend / Compensation: ${pay}`,
        `• Program Start Date: ${start}`,
        `• Offer Expiration: ${expires}`,
        "",
        `You will be paired with a dedicated mentor and collaborate on production projects alongside our core team. Let us know your decision by ${expires} through your ATS Qveto Candidate Dashboard.`,
        "",
        `We look forward to welcoming you,`,
        `${company} Early Talent Team`,
      ].join("\n");

    case "standard_offer_v1":
    default:
      return [
        `Dear ${candidate},`,
        "",
        `We are pleased to extend an offer of employment for the position of ${role} at ${company}. Throughout our conversations, the team was impressed by your experience and collaborative approach.`,
        "",
        `Offer Highlights:`,
        `• Base Salary: ${pay} per year`,
        `• Target Start Date: ${start}`,
        `• Benefits: Health coverage, paid time off, and flexible work stipend starting on day one`,
        `• Offer Valid Through: ${expires}`,
        "",
        `This offer is contingent upon standard onboarding verification and execution of company confidentiality policies.`,
        "",
        `Please review these details and submit your acceptance or decline in your ATS Qveto Candidate Dashboard by ${expires}.`,
        "",
        `Sincerely,`,
        `${company} Talent Team`,
      ].join("\n");
  }
}

export function getTemplateLabel(templateName: string): string {
  return (
    OFFER_TEMPLATES.find((tpl) => tpl.id === templateName)?.label ?? templateName
  );
}

/**
 * Mirrors Task 3.3 lifecycle rules: draft -> issued -> accepted | declined.
 */
export function getNextHrOfferStatuses(current: OfferStatus): OfferStatus[] {
  if (current === "draft") return ["issued"];
  return [];
}

export function isTaskOverdue(task: OnboardingTask): boolean {
  if (task.status === "completed" || !task.dueDate) return false;
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today;
}

export function computeOnboardingProgress(tasks: OnboardingTask[]): {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  percent: number;
} {
  const total = tasks.length;
  let completed = 0;
  let inProgress = 0;
  let pending = 0;

  for (const task of tasks) {
    if (task.status === "completed") completed += 1;
    else if (task.status === "in_progress") inProgress += 1;
    else pending += 1;
  }

  return {
    total,
    completed,
    inProgress,
    pending,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

function buildQuery(params: Record<string, string | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && value.trim()) {
      qs.set(key, value.trim());
    }
  }
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : "";
}

export async function listOffers(
  params: OfferQueryParams = {}
): Promise<OfferListResponse> {
  return apiFetch<OfferListResponse>(
    `/offers${buildQuery({
      status: params.status || undefined,
      search: params.search,
      scope: params.scope,
    })}`
  );
}

export async function getOfferById(id: string): Promise<{ offer: OfferRecord }> {
  return apiFetch<{ offer: OfferRecord }>(`/offers/${encodeURIComponent(id)}`);
}

export async function createOffer(
  payload: CreateOfferPayload
): Promise<{ offer: OfferRecord }> {
  return apiFetch<{ offer: OfferRecord }>("/offers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateOfferStatus(
  id: string,
  status: OfferStatus
): Promise<{ offer: OfferRecord }> {
  return apiFetch<{ offer: OfferRecord }>(
    `/offers/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

export async function listOnboardingTasks(
  params: OnboardingQueryParams = {}
): Promise<OnboardingListResponse> {
  return apiFetch<OnboardingListResponse>(
    `/onboarding${buildQuery({
      offerId: params.offerId,
      status: params.status || undefined,
      scope: params.scope,
    })}`
  );
}

export async function createOnboardingTask(
  payload: CreateOnboardingTaskPayload
): Promise<{ task: OnboardingTask }> {
  return apiFetch<{ task: OnboardingTask }>("/onboarding", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateOnboardingTask(
  id: string,
  payload: UpdateOnboardingTaskPayload
): Promise<{ task: OnboardingTask }> {
  return apiFetch<{ task: OnboardingTask }>(
    `/onboarding/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}
