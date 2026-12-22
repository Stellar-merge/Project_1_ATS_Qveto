import { apiFetch } from "@/lib/api";

export type ApplicationStage =
  | "Applied"
  | "Screening"
  | "Interview"
  | "Selected"
  | "Offered";

export const STAGE_ORDER: ApplicationStage[] = [
  "Applied",
  "Screening",
  "Interview",
  "Selected",
  "Offered",
];

export const ALLOWED_STAGE_TRANSITIONS: Record<
  ApplicationStage,
  ApplicationStage[]
> = {
  Applied: ["Screening"],
  Screening: ["Interview"],
  Interview: ["Selected"],
  Selected: ["Offered"],
  Offered: [],
};

export interface StageHistoryItem {
  id: string;
  applicationId: string;
  changedBy: string | null;
  changedByName: string | null;
  changedByRole: string | null;
  fromStage: ApplicationStage | null;
  toStage: ApplicationStage;
  notes: string | null;
  createdAt: string;
}

export interface CandidateApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  jobLocation: string | null;
  jobEmploymentType: string;
  jobStatus: string;
  companyId: string;
  companyName: string;
  candidateId: string;
  resumeId: string | null;
  resumeFilename: string | null;
  stage: ApplicationStage;
  coverNote: string | null;
  appliedAt: string;
  updatedAt: string;
  stageHistory: StageHistoryItem[];
}

export interface HrApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  companyId: string;
  companyName: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  candidateHeadline: string;
  candidateLocation: string;
  candidateYearsExperience: number;
  candidateSkills: string[];
  resumeId: string | null;
  resumeFilename: string | null;
  stage: ApplicationStage;
  coverNote: string | null;
  appliedAt: string;
  updatedAt: string;
  stageHistory: StageHistoryItem[];
}

export interface HrApplicationsResponse {
  applications: HrApplication[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function submitApplication(payload: {
  jobId: string;
  resumeId?: string | null;
  coverNote?: string | null;
}): Promise<{ application: CandidateApplication }> {
  return apiFetch<{ application: CandidateApplication }>("/applications", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getMyApplications(): Promise<{
  applications: CandidateApplication[];
}> {
  return apiFetch<{ applications: CandidateApplication[] }>("/applications/me");
}

export async function getHrApplications(params: {
  search?: string;
  jobId?: string;
  stage?: string;
  page?: number;
  limit?: number;
} = {}): Promise<HrApplicationsResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.jobId?.trim()) qs.set("jobId", params.jobId.trim());
  if (params.stage?.trim()) qs.set("stage", params.stage.trim());
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return apiFetch<HrApplicationsResponse>(
    `/hr/applications${query ? `?${query}` : ""}`
  );
}

export async function transitionApplicationStage(
  applicationId: string,
  payload: { stage: ApplicationStage; notes?: string | null }
): Promise<{ application: HrApplication }> {
  return apiFetch<{ application: HrApplication }>(
    `/hr/applications/${encodeURIComponent(applicationId)}/stage`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}
