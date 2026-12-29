import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { z } from "zod";
import { env } from "../config/env.js";
import type { ParsedResumeText } from "../utils/resumeParser.js";

const MAX_JD_CHARS = 10_000;

export const atsSectionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  score: z.number().int().min(0).max(100),
  note: z.string().trim().min(1).max(280),
});

export const atsLlmOutputSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  grade: z.string().trim().min(1).max(80),
  checkpointCount: z.number().int().min(1).max(30).default(12),
  sections: z.array(atsSectionSchema).min(1).max(5),
  passedChecks: z.array(z.string().trim().min(1).max(280)).max(10),
  risks: z.array(z.string().trim().min(1).max(280)).max(10),
  missingKeywords: z.array(z.string().trim().min(1).max(80)).max(15),
  recommendations: z.array(z.string().trim().min(1).max(400)).max(10),
});

export type ATSAnalysisResult = z.infer<typeof atsLlmOutputSchema> & {
  provider: "gemini" | "heuristic";
  model?: string;
  fallbackReason?: string;
  extractedChars: number;
  isLikelyScannedPdf: boolean;
};

const GEMINI_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    overallScore: { type: Type.INTEGER },
    grade: { type: Type.STRING },
    checkpointCount: { type: Type.INTEGER },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          score: { type: Type.INTEGER },
          note: { type: Type.STRING },
        },
        required: ["name", "score", "note"],
      },
    },
    passedChecks: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    risks: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    missingKeywords: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    recommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "overallScore",
    "grade",
    "checkpointCount",
    "sections",
    "passedChecks",
    "risks",
    "missingKeywords",
    "recommendations",
  ],
};

function computeGrade(score: number): string {
  if (score >= 90) return "A (Strong Match)";
  if (score >= 80) return "A- (Interview Ready)";
  if (score >= 70) return "B (Good — Needs Polish)";
  return "C (Needs Optimization)";
}

function extractKeywords(text: string): string[] {
  const stopWords = new Set([
    "about", "above", "after", "again", "against", "all", "also", "and", "any",
    "are", "because", "been", "before", "being", "between", "both", "build",
    "but", "can", "could", "doing", "each", "for", "from", "have", "having",
    "here", "how", "into", "just", "more", "most", "must", "not", "other",
    "our", "out", "over", "role", "should", "some", "such", "team", "than",
    "that", "the", "their", "them", "then", "there", "these", "they", "this",
    "those", "through", "under", "using", "very", "want", "was", "were",
    "what", "when", "where", "which", "while", "who", "will", "with", "work",
    "working", "years", "you", "your",
  ]);
  const tokens = text.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) ?? [];
  const counts = new Map<string, number>();
  for (const token of tokens) {
    if (stopWords.has(token)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([word]) => word);
}

/** Deterministic fallback scorer used when Gemini is unconfigured or unavailable. */
export function analyzeHeuristic(
  parsed: ParsedResumeText,
  jobDescription: string,
  fileExt: string,
  fallbackReason?: string
): ATSAnalysisResult {
  const normalizedText = parsed.text.toLowerCase();
  const hasText = normalizedText.trim().length > 0;
  const standardSections = ["experience", "education", "skills"];
  const foundSections = standardSections.filter((sec) =>
    normalizedText.includes(sec)
  );

  const passedChecks: string[] = [];
  const risks: string[] = [];
  const recommendations: string[] = [];

  if (fileExt === ".pdf" || fileExt === ".docx" || fileExt === ".txt") {
    passedChecks.push(`Supported ATS file format (${fileExt.toUpperCase().slice(1)})`);
  }

  let formatScore = fileExt === ".docx" || fileExt === ".txt" ? 94 : 88;
  if (hasText && !parsed.isLikelyScannedPdf) {
    if (foundSections.length >= 2) {
      passedChecks.push(
        `Detected standard resume sections (${foundSections.join(", ")})`
      );
    } else {
      risks.push(
        "Standard section headers (Experience, Education, Skills) were not clearly detected."
      );
      recommendations.push("Use explicit headings: Experience, Education, and Skills.");
      formatScore = Math.max(66, formatScore - 16);
    }

    if (/\d+%|\$\d+|\d+\+/.test(parsed.text)) {
      passedChecks.push("Includes quantifiable metrics or impact figures.");
    } else {
      recommendations.push(
        "Add measurable outcomes (e.g., percentages, latency reductions, revenue, or user scale)."
      );
    }
  } else {
    formatScore = 62;
    risks.push(
      parsed.isLikelyScannedPdf
        ? "Uploaded PDF appears to be scanned/image-only with minimal selectable text."
        : "Very little readable text was extracted from the resume."
    );
    recommendations.push(
      "Export a text-selectable PDF or DOCX, or paste your resume text directly for accurate ATS scoring."
    );
  }

  let keywordScore = 78;
  const missingKeywords: string[] = [];
  const trimmedJd = jobDescription.trim();
  if (trimmedJd.length > 0 && hasText && !parsed.isLikelyScannedPdf) {
    const jdKeywords = extractKeywords(trimmedJd);
    const matched = jdKeywords.filter((kw) => normalizedText.includes(kw));
    const missing = jdKeywords.filter((kw) => !normalizedText.includes(kw));
    keywordScore =
      jdKeywords.length > 0
        ? Math.round((matched.length / jdKeywords.length) * 100)
        : 78;
    missingKeywords.push(...missing.slice(0, 6));
    if (matched.length > 0) {
      passedChecks.push(
        `Matched ${matched.length} of ${jdKeywords.length} job description keywords.`
      );
    }
    if (missingKeywords.length > 0) {
      recommendations.push(
        "Incorporate relevant missing keywords naturally into your Experience and Skills sections."
      );
    }
  } else if (trimmedJd.length === 0) {
    recommendations.push(
      "Select a published job or paste a job description to unlock targeted keyword gap analysis."
    );
  }

  const impactScore =
    hasText && !parsed.isLikelyScannedPdf
      ? Math.min(
          95,
          68 + (/\d+%|\$\d+/.test(parsed.text) ? 16 : 4) + foundSections.length * 4
        )
      : 65;

  const overallScore = Math.round(
    formatScore * 0.35 + keywordScore * 0.4 + impactScore * 0.25
  );

  return {
    overallScore,
    grade: computeGrade(overallScore),
    checkpointCount: 10,
    sections: [
      {
        name: "Format & Parsing",
        score: formatScore,
        note: "File structure and standard section readability.",
      },
      {
        name: "Keyword Alignment",
        score: keywordScore,
        note:
          trimmedJd.length > 0
            ? "Comparison against target job description terms."
            : "Add a job description for targeted keyword scoring.",
      },
      {
        name: "Impact & Structure",
        score: impactScore,
        note: "Quantifiable metrics and clarity of achievements.",
      },
    ],
    passedChecks,
    risks,
    missingKeywords,
    recommendations,
    provider: "heuristic",
    ...(fallbackReason ? { fallbackReason } : {}),
    extractedChars: parsed.charCount,
    isLikelyScannedPdf: parsed.isLikelyScannedPdf,
  };
}

function buildGeminiPrompt(
  resumeText: string,
  jobDescription: string,
  source: ParsedResumeText["source"]
): string {
  const jdBlock =
    jobDescription.trim().length > 0
      ? jobDescription.trim().slice(0, MAX_JD_CHARS)
      : "No specific job description provided. Evaluate general software/professional ATS readiness, clarity, measurable impact, and structure.";

  return [
    `Source format: ${source.toUpperCase()}`,
    "",
    "=== TARGET JOB DESCRIPTION ===",
    jdBlock,
    "",
    "=== RESUME TEXT ===",
    resumeText,
  ].join("\n");
}

/**
 * Evaluates extracted resume text against an optional job description using
 * Gemini 2.5 Flash, with automatic zod validation and heuristic fallback.
 */
export async function analyzeResumeWithGemini(params: {
  parsed: ParsedResumeText;
  jobDescription: string;
  fileExt: string;
  apiKeyOverride?: string;
}): Promise<ATSAnalysisResult> {
  const { parsed, jobDescription, fileExt, apiKeyOverride } = params;
  const effectiveApiKey =
    apiKeyOverride !== undefined ? apiKeyOverride.trim() : env.geminiApiKey;

  if (!effectiveApiKey) {
    return analyzeHeuristic(
      parsed,
      jobDescription,
      fileExt,
      "GEMINI_API_KEY is not set; using local heuristic fallback."
    );
  }

  if (parsed.isLikelyScannedPdf || parsed.text.trim().length < 30) {
    return analyzeHeuristic(
      parsed,
      jobDescription,
      fileExt,
      "Insufficient selectable text extracted from resume; skipped LLM call."
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey: effectiveApiKey });
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: buildGeminiPrompt(parsed.text, jobDescription, parsed.source),
      config: {
        systemInstruction: [
          "You are an expert Applicant Tracking System (ATS) and technical recruiter.",
          "Analyze the resume strictly based on its actual content and the target job description (if provided).",
          "Never fabricate skills or experience that do not appear in the resume.",
          "Return JSON strictly conforming to the schema:",
          "- overallScore: integer 0-100",
          "- grade: concise label like 'A (Strong Match)', 'A- (Interview Ready)', 'B (Good — Needs Polish)', or 'C (Needs Optimization)'",
          "- checkpointCount: integer (12)",
          "- sections: 3 items ('Format & Parsing', 'Keyword Alignment', 'Impact & Structure') each with integer score 0-100 and concise note",
          "- passedChecks: 2-5 concrete strengths found in the resume",
          "- risks: 1-5 ATS parsing or content risks",
          "- missingKeywords: up to 8 relevant missing terms from the job description (empty array if no JD or none missing)",
          "- recommendations: 2-5 specific, actionable rewrite recommendations referencing actual bullets or sections",
        ].join(" "),
        responseMimeType: "application/json",
        responseSchema: GEMINI_RESPONSE_SCHEMA,
        temperature: 0.2,
        abortSignal: AbortSignal.timeout(env.llmTimeoutMs),
      },
    });

    const rawJson = response.text?.trim();
    if (!rawJson) {
      throw new Error("Gemini returned an empty response");
    }

    const parsedJson = JSON.parse(rawJson);
    const validated = atsLlmOutputSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new Error(
        `Gemini JSON validation failed: ${
          validated.error.issues[0]?.message ?? "invalid structure"
        }`
      );
    }

    return {
      ...validated.data,
      provider: "gemini",
      model: env.geminiModel,
      extractedChars: parsed.charCount,
      isLikelyScannedPdf: parsed.isLikelyScannedPdf,
    };
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : "Unexpected Gemini API error";
    console.warn(`ATS Gemini fallback triggered (${env.geminiModel}): ${reason}`);
    return analyzeHeuristic(
      parsed,
      jobDescription,
      fileExt,
      `Gemini analysis unavailable (${reason}); showing local fallback score.`
    );
  }
}
