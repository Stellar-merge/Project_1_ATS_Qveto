import { apiFetch } from "@/lib/api";

export type InterviewType = "PHONE" | "VIDEO" | "ONSITE" | "TECHNICAL";
export type InterviewStatus = "scheduled" | "rescheduled" | "completed" | "cancelled";
export type InterviewRecommendation =
  | "strong_yes"
  | "yes"
  | "neutral"
  | "no"
  | "strong_no";

export interface InterviewFeedback {
  rating: number;
  recommendation: string;
  strengths?: string;
  concerns?: string;
  summary: string;
}

export interface InterviewEvent {
  id: string;
  applicationId: string;
  jobId?: string;
  jobTitle: string;
  companyId?: string;
  companyName: string;
  candidateId?: string;
  candidateName: string;
  candidateEmail: string;
  interviewerId?: string;
  interviewerName: string;
  title: string;
  interviewType: InterviewType;
  scheduledStart: string;
  scheduledEnd: string;
  meetingLinkOrLocation: string;
  status: InterviewStatus;
  notes: string;
  feedback?: InterviewFeedback;
}

export async function listInterviews(
  status?: string
): Promise<{ interviews: InterviewEvent[] }> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiFetch<{ interviews: InterviewEvent[] }>(`/interviews${qs}`);
}

export async function createInterview(payload: {
  applicationId: string;
  title: string;
  interviewType: InterviewType;
  scheduledStart: string;
  scheduledEnd: string;
  meetingLinkOrLocation?: string | null;
  notes?: string | null;
}): Promise<{ interview: InterviewEvent }> {
  return apiFetch<{ interview: InterviewEvent }>("/interviews", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateInterview(
  id: string,
  payload: {
    status?: InterviewStatus;
    scheduledStart?: string;
    scheduledEnd?: string;
    meetingLinkOrLocation?: string | null;
    notes?: string | null;
  }
): Promise<{ interview: InterviewEvent }> {
  return apiFetch<{ interview: InterviewEvent }>(
    `/interviews/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export async function submitInterviewFeedback(
  id: string,
  payload: {
    rating: number;
    recommendation: InterviewRecommendation;
    strengths?: string | null;
    concerns?: string | null;
    summary: string;
  }
): Promise<{ interview: InterviewEvent }> {
  return apiFetch<{ interview: InterviewEvent }>(
    `/interviews/${encodeURIComponent(id)}/feedback`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}
