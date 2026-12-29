import { apiFetch } from "@/lib/api";

export type EmploymentType =
  | "FULL_TIME"
  | "PART_TIME"
  | "CONTRACT"
  | "INTERNSHIP";

export type JobStatus = "draft" | "published" | "closed" | "archived";

export interface Job {
  id: string;
  companyId: string;
  companyName: string;
  companySlug: string;
  createdBy: string;
  title: string;
  department: string | null;
  location: string | null;
  employmentType: EmploymentType;
  status: JobStatus;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  description: string;
  requirements: string[];
  publishedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JobPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface JobListResponse {
  jobs: Job[];
  pagination: JobPagination;
}

export interface JobQueryParams {
  search?: string;
  employmentType?: EmploymentType | "";
  location?: string;
  department?: string;
  status?: JobStatus | "";
  scope?: "manage";
  page?: number;
  limit?: number;
}

export interface CreateJobPayload {
  companyId?: string;
  title: string;
  department?: string | null;
  location?: string | null;
  employmentType: EmploymentType;
  status: "draft" | "published";
  salaryMin?: number | null;
  salaryMax?: number | null;
  currency: string;
  description: string;
  requirements: string[];
}

export interface UpdateJobPayload {
  title?: string;
  department?: string | null;
  location?: string | null;
  employmentType?: EmploymentType;
  salaryMin?: number | null;
  salaryMax?: number | null;
  currency?: string;
  description?: string;
  requirements?: string[];
}

export const EMPLOYMENT_TYPE_OPTIONS: { value: EmploymentType; label: string }[] = [
  { value: "FULL_TIME", label: "Full-time" },
  { value: "PART_TIME", label: "Part-time" },
  { value: "CONTRACT", label: "Contract" },
  { value: "INTERNSHIP", label: "Internship" },
];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
  INTERNSHIP: "Internship",
};

export const JOB_STATUS_OPTIONS: { value: JobStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "closed", label: "Closed" },
  { value: "archived", label: "Archived" },
];

/**
 * Mirrors backend `ALLOWED_STATUS_TRANSITIONS` in `backend/src/routes/jobs.ts`.
 */
export const ALLOWED_JOB_STATUS_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  draft: ["draft", "published", "archived"],
  published: ["published", "closed", "archived"],
  closed: ["closed", "published", "archived"],
  archived: ["archived"],
};

export function getNextJobStatuses(current: JobStatus): JobStatus[] {
  return ALLOWED_JOB_STATUS_TRANSITIONS[current].filter((s) => s !== current);
}

export function getStatusActionLabel(current: JobStatus, next: JobStatus): string {
  if (next === "published") {
    return current === "closed" ? "Reopen" : "Publish";
  }
  if (next === "closed") return "Close";
  if (next === "archived") return "Archive";
  return next;
}

export function formatSalaryRange(
  salaryMin: number | null,
  salaryMax: number | null,
  currency = "USD"
): string {
  if (salaryMin == null && salaryMax == null) {
    return "Compensation undisclosed";
  }

  let formatter: Intl.NumberFormat;
  try {
    formatter = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
    });
  } catch {
    formatter = new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 0,
    });
  }

  if (salaryMin != null && salaryMax != null) {
    if (salaryMin === salaryMax) return formatter.format(salaryMin);
    return `${formatter.format(salaryMin)} – ${formatter.format(salaryMax)}`;
  }
  if (salaryMin != null) return `From ${formatter.format(salaryMin)}`;
  return `Up to ${formatter.format(salaryMax!)}`;
}

export function formatJobDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function buildJobsQueryString(params: JobQueryParams): string {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.employmentType) qs.set("employmentType", params.employmentType);
  if (params.location?.trim()) qs.set("location", params.location.trim());
  if (params.department?.trim()) qs.set("department", params.department.trim());
  if (params.status) qs.set("status", params.status);
  if (params.scope) qs.set("scope", params.scope);
  if (params.page && params.page > 0) qs.set("page", String(params.page));
  if (params.limit && params.limit > 0) qs.set("limit", String(params.limit));
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : "";
}

export async function listJobs(params: JobQueryParams = {}): Promise<JobListResponse> {
  return apiFetch<JobListResponse>(`/jobs${buildJobsQueryString(params)}`);
}

export async function getJobById(id: string): Promise<{ job: Job }> {
  return apiFetch<{ job: Job }>(`/jobs/${encodeURIComponent(id)}`);
}

export async function createJob(payload: CreateJobPayload): Promise<{ job: Job }> {
  return apiFetch<{ job: Job }>("/jobs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateJob(
  id: string,
  payload: UpdateJobPayload
): Promise<{ job: Job }> {
  return apiFetch<{ job: Job }>(`/jobs/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function updateJobStatus(
  id: string,
  status: JobStatus
): Promise<{ job: Job }> {
  return apiFetch<{ job: Job }>(`/jobs/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}
