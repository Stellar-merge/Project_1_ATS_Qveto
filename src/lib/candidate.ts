import { ApiError, apiFetch, getStoredToken } from "@/lib/api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

export const ALLOWED_RESUME_EXTENSIONS = [".pdf", ".docx", ".txt"] as const;

export const ALLOWED_RESUME_MIME_TYPES = new Set<string>([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

const parsedMaxMb = Number(process.env.NEXT_PUBLIC_MAX_FILE_SIZE_MB);
export const MAX_RESUME_SIZE_MB =
  Number.isFinite(parsedMaxMb) && parsedMaxMb > 0 ? parsedMaxMb : 5;
export const MAX_RESUME_SIZE_BYTES = MAX_RESUME_SIZE_MB * 1024 * 1024;

export interface CandidateProfile {
  id?: string;
  userId?: string;
  headline: string;
  location: string;
  yearsExperience: number;
  skills: string[];
  portfolioUrl: string;
  summary: string;
  updatedAt?: string;
}

export interface ResumeMetadata {
  id: string;
  candidateId?: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256?: string;
  uploadedAt: string;
}

export interface CandidateProfileResponse {
  profile: Partial<CandidateProfile> | null;
  resumes?: ResumeMetadata[];
}

export interface ATSAnalysisSection {
  name: string;
  score: number;
  note?: string;
}

export interface ATSAnalysisResult {
  overallScore: number;
  grade?: string;
  sections?: ATSAnalysisSection[];
  passedChecks?: string[];
  risks?: string[];
  missingKeywords?: string[];
  recommendations?: string[];
  checkpointCount?: number;
  provider?: "gemini" | "heuristic";
  model?: string;
  fallbackReason?: string;
  extractedChars?: number;
  isLikelyScannedPdf?: boolean;
}

export interface ResumeUploadResponse {
  resume?: ResumeMetadata;
  analysis?: ATSAnalysisResult;
  message?: string;
}

export function getFileExtension(filename: string): string {
  const index = filename.lastIndexOf(".");
  if (index === -1) return "";
  return filename.slice(index).toLowerCase();
}

/**
 * Validates resume extension, MIME type (when provided by the browser), and size.
 * Returns an error string if invalid, or `null` if valid.
 */
export function validateResumeFile(file: File): string | null {
  if (!file) return "Please select a resume file.";

  const ext = getFileExtension(file.name);
  const hasAllowedExt = (ALLOWED_RESUME_EXTENSIONS as readonly string[]).includes(
    ext
  );

  if (!hasAllowedExt) {
    return `Unsupported file type "${ext || "unknown"}". Upload a PDF, DOCX, or TXT file.`;
  }

  if (file.type && !ALLOWED_RESUME_MIME_TYPES.has(file.type.toLowerCase())) {
    // Some OS/browsers report application/octet-stream for .docx/.txt
    if (file.type.toLowerCase() !== "application/octet-stream") {
      return `Invalid file MIME type (${file.type}). Allowed formats: PDF, DOCX, or TXT.`;
    }
  }

  if (file.size === 0) {
    return "The selected file is empty. Please choose a valid resume.";
  }

  if (file.size > MAX_RESUME_SIZE_BYTES) {
    return `File exceeds the ${MAX_RESUME_SIZE_MB} MB limit (${formatFileSize(
      file.size
    )}). Please upload a smaller file.`;
  }

  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export async function getCandidateProfile(): Promise<CandidateProfileResponse> {
  return apiFetch<CandidateProfileResponse>("/candidate/profile");
}

export async function updateCandidateProfile(payload: {
  headline: string | null;
  location: string | null;
  yearsExperience: number;
  skills: string[];
  portfolioUrl: string | null;
  summary: string | null;
}): Promise<CandidateProfileResponse> {
  return apiFetch<CandidateProfileResponse>("/candidate/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export interface UploadResumeOptions {
  jobId?: string;
  jobDescription?: string;
  resumeText?: string;
}

function buildResumeFormData(
  file: File | null,
  options: UploadResumeOptions
): FormData {
  const formData = new FormData();
  if (file) {
    formData.append("file", file);
  }
  if (options.jobId?.trim()) {
    formData.append("jobId", options.jobId.trim());
  }
  if (options.jobDescription?.trim()) {
    formData.append("jobDescription", options.jobDescription.trim());
  }
  if (options.resumeText?.trim()) {
    formData.append("resumeText", options.resumeText.trim());
  }
  return formData;
}

export async function analyzeResumePublic(
  file: File | null,
  options: UploadResumeOptions = {}
): Promise<ResumeUploadResponse> {
  return apiFetch<ResumeUploadResponse>("/resumes/analyze", {
    method: "POST",
    body: buildResumeFormData(file, options),
  });
}

export async function uploadResume(
  file: File | null,
  options: UploadResumeOptions = {}
): Promise<ResumeUploadResponse> {
  return apiFetch<ResumeUploadResponse>("/resumes/upload", {
    method: "POST",
    body: buildResumeFormData(file, options),
  });
}

/**
 * Downloads a private resume file via the RBAC-protected backend endpoint.
 * Never links directly to a static uploads/ path.
 */
export async function downloadResume(
  resumeId: string,
  fallbackFilename = "resume"
): Promise<void> {
  const token = getStoredToken();
  const headers = new Headers();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(
    `${API_BASE_URL}/resumes/${encodeURIComponent(resumeId)}/download`,
    {
      method: "GET",
      headers,
      credentials: "include",
    }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const message =
      typeof data?.error === "string"
        ? data.error
        : `Failed to download resume (${response.status})`;
    throw new ApiError(message, response.status);
  }

  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(objectUrl);
}
