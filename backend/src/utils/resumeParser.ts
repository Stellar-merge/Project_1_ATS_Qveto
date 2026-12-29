const MAX_RESUME_CHARS = 24_000;
const MIN_MEANINGFUL_TEXT_CHARS = 30;

export class ResumeParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResumeParseError";
  }
}

export interface ParsedResumeText {
  text: string;
  charCount: number;
  wasTruncated: boolean;
  isLikelyScannedPdf: boolean;
  source: "pdf" | "docx" | "txt" | "pasted";
}

function normalizeText(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractFromPdf(buffer: Buffer): Promise<string> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    return result.text ?? "";
  } catch (err) {
    throw new ResumeParseError(
      `Failed to parse PDF file (${
        err instanceof Error ? err.message : "corrupted or unsupported PDF"
      }). Try uploading DOCX or pasting your resume text.`
    );
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

async function extractFromDocx(buffer: Buffer): Promise<string> {
  try {
    const mammoth = (await import("mammoth")).default;
    const result = await mammoth.extractRawText({ buffer });
    return result.value ?? "";
  } catch (err) {
    throw new ResumeParseError(
      `Failed to parse DOCX file (${
        err instanceof Error ? err.message : "invalid DOCX archive"
      }).`
    );
  }
}

/**
 * Extracts, normalizes, and length-caps resume text from PDF, DOCX, TXT buffers
 * or pasted fallback text.
 */
export async function extractResumeText(params: {
  buffer?: Buffer;
  fileExt?: string;
  pastedText?: string;
}): Promise<ParsedResumeText> {
  const pasted = normalizeText(params.pastedText ?? "");
  const ext = (params.fileExt ?? "").toLowerCase();

  let rawExtracted = "";
  let source: ParsedResumeText["source"] = "pasted";

  if (params.buffer && ext) {
    if (ext === ".pdf") {
      rawExtracted = normalizeText(await extractFromPdf(params.buffer));
      source = "pdf";
    } else if (ext === ".docx") {
      rawExtracted = normalizeText(await extractFromDocx(params.buffer));
      source = "docx";
    } else if (ext === ".txt") {
      rawExtracted = normalizeText(params.buffer.toString("utf8"));
      source = "txt";
    }
  }

  const isLikelyScannedPdf =
    source === "pdf" &&
    rawExtracted.length < MIN_MEANINGFUL_TEXT_CHARS &&
    pasted.length === 0;

  // Prefer pasted text if binary extraction yielded insufficient text
  const combined =
    rawExtracted.length >= MIN_MEANINGFUL_TEXT_CHARS
      ? rawExtracted
      : pasted || rawExtracted;

  if (rawExtracted.length < MIN_MEANINGFUL_TEXT_CHARS && pasted.length > 0) {
    source = "pasted";
  }

  const wasTruncated = combined.length > MAX_RESUME_CHARS;
  const text = wasTruncated ? combined.slice(0, MAX_RESUME_CHARS) : combined;

  return {
    text,
    charCount: text.length,
    wasTruncated,
    isLikelyScannedPdf,
    source,
  };
}
