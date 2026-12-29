import assert from "node:assert/strict";
import type { Server } from "node:http";
import { after, before, describe, it } from "node:test";
import zlib from "node:zlib";
import { app } from "../backend/src/app.js";
import { env } from "../backend/src/config/env.js";
import { pool } from "../backend/src/config/db.js";
import {
  analyzeResumeWithGemini,
  atsLlmOutputSchema,
} from "../backend/src/services/atsAnalyzer.js";
import {
  extractResumeText,
  ResumeParseError,
} from "../backend/src/utils/resumeParser.js";

/** Builds a minimal valid single-page PDF containing selectable text. */
function buildMinimalPdf(text: string): Buffer {
  const safeText = text.replace(/[()\\]/g, "");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${safeText}) Tj\nET`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(entries: Array<{ name: string; content: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const data = Buffer.from(entry.content, "utf8");
    const compressed = zlib.deflateRawSync(data);
    const sum = crc32(data);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(sum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);

    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(sum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centralParts.push(central);

    offset += local.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

/** Builds a minimal valid DOCX archive containing word/document.xml. */
async function buildMinimalDocx(paragraphText: string): Promise<Buffer> {
  return buildZip([
    {
      name: "[Content_Types].xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
    },
    {
      name: "_rels/.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
    },
    {
      name: "word/document.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>${paragraphText}</w:t></w:r></w:p>
  </w:body>
</w:document>`,
    },
  ]);
}

describe("ATS Pipeline — Extraction, LLM Schema & Public Analyze Route", () => {
  let server: Server;
  let baseUrl = "";

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === "object") {
          baseUrl = `http://127.0.0.1:${addr.port}/api`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  });

  it("extracts text from TXT, PDF, and DOCX buffers and detects scanned/corrupted PDFs", async () => {
    const txtParsed = await extractResumeText({
      buffer: Buffer.from("Experience\nBuilt TypeScript APIs with 40% faster queries.", "utf8"),
      fileExt: ".txt",
    });
    assert.equal(txtParsed.source, "txt");
    assert.match(txtParsed.text, /TypeScript APIs/);

    const pdfBuf = buildMinimalPdf(
      "Experience Built Next.js and PostgreSQL services Skills TypeScript Education BS CS"
    );
    const pdfParsed = await extractResumeText({ buffer: pdfBuf, fileExt: ".pdf" });
    assert.equal(pdfParsed.source, "pdf");
    assert.equal(pdfParsed.isLikelyScannedPdf, false);
    assert.match(pdfParsed.text, /PostgreSQL/);

    const emptyPdfBuf = buildMinimalPdf("Hi");
    const scannedParsed = await extractResumeText({
      buffer: emptyPdfBuf,
      fileExt: ".pdf",
    });
    assert.equal(scannedParsed.isLikelyScannedPdf, true);

    const docxBuf = await buildMinimalDocx(
      "Experience Senior Node.js Engineer Skills TypeScript PostgreSQL 50% latency drop"
    );
    const docxParsed = await extractResumeText({
      buffer: docxBuf,
      fileExt: ".docx",
    });
    assert.equal(docxParsed.source, "docx");
    assert.match(docxParsed.text, /Node\.js Engineer/);

    await assert.rejects(
      () =>
        extractResumeText({
          buffer: Buffer.from("not-a-real-pdf", "utf8"),
          fileExt: ".pdf",
        }),
      ResumeParseError
    );
  });

  it("validates structured ATS output and falls back cleanly when API key is empty", async () => {
    const parsed = await extractResumeText({
      pastedText:
        "Experience\nSenior TypeScript Engineer improving PostgreSQL throughput by 35%.\nEducation\nB.Tech CS\nSkills\nTypeScript, Next.js, Node.js",
    });
    const result = await analyzeResumeWithGemini({
      parsed,
      jobDescription: "Looking for TypeScript, Next.js, PostgreSQL, and Docker experience.",
      fileExt: ".pdf",
      apiKeyOverride: "",
    });

    const schemaCheck = atsLlmOutputSchema.safeParse(result);
    assert.equal(schemaCheck.success, true);
    assert.ok(result.overallScore >= 50 && result.overallScore <= 100);
    assert.equal(result.provider, "heuristic");
    assert.ok(result.missingKeywords.includes("docker"));
  });

  it(
    "scores via live Gemini 2.5 Flash API when GEMINI_API_KEY is configured",
    {
      skip: !env.geminiApiKey
        ? "GEMINI_API_KEY is not set in .env"
        : false,
    },
    async () => {
      const pdfBuf = buildMinimalPdf(
        "Experience Senior Full-Stack Engineer built Next.js and PostgreSQL APIs cutting latency by 45% Education BS CS Skills TypeScript Node.js"
      );
      const form = new FormData();
      form.append(
        "file",
        new Blob([new Uint8Array(pdfBuf)], { type: "application/pdf" }),
        "gemini-live-check.pdf"
      );
      form.append(
        "jobDescription",
        "Seeking Senior Engineer skilled in TypeScript, Next.js, PostgreSQL, and Docker."
      );

      const res = await fetch(`${baseUrl}/resumes/analyze`, {
        method: "POST",
        body: form,
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.analysis.provider, "gemini");
      assert.equal(body.analysis.model, env.geminiModel);
      assert.equal(atsLlmOutputSchema.safeParse(body.analysis).success, true);
    }
  );

  it("allows unauthenticated POST /api/resumes/analyze across PDF, DOCX, and pasted text", async () => {
    // Missing file and text -> 400
    const emptyForm = new FormData();
    const emptyRes = await fetch(`${baseUrl}/resumes/analyze`, {
      method: "POST",
      body: emptyForm,
    });
    assert.equal(emptyRes.status, 400);

    // Unsupported extension -> 400
    const exeForm = new FormData();
    exeForm.append(
      "file",
      new Blob(["MZ"], { type: "application/octet-stream" }),
      "bad.exe"
    );
    const exeRes = await fetch(`${baseUrl}/resumes/analyze`, {
      method: "POST",
      body: exeForm,
    });
    assert.equal(exeRes.status, 400);

    // Real PDF upload without auth -> 200 with extractedChars & analysis
    const pdfBuf = buildMinimalPdf(
      "Experience Built Next.js and PostgreSQL services improving latency by 45% Education BS Skills TypeScript"
    );
    const pdfForm = new FormData();
    pdfForm.append(
      "file",
      new Blob([new Uint8Array(pdfBuf)], { type: "application/pdf" }),
      "guest-resume.pdf"
    );
    pdfForm.append(
      "jobDescription",
      "Seeking engineer with TypeScript, PostgreSQL, Next.js, and Kubernetes skills."
    );

    const pdfRes = await fetch(`${baseUrl}/resumes/analyze`, {
      method: "POST",
      body: pdfForm,
    });
    assert.equal(pdfRes.status, 200);
    const pdfBody = await pdfRes.json();
    assert.equal(pdfBody.resume, undefined);
    assert.ok(pdfBody.analysis.overallScore > 0);
    assert.ok(pdfBody.analysis.extractedChars > 30);
    assert.equal(pdfBody.analysis.isLikelyScannedPdf, false);

    // Real DOCX upload without auth -> 200
    const docxBuf = await buildMinimalDocx(
      "Experience Backend Engineer Skills Node.js PostgreSQL TypeScript 30% faster"
    );
    const docxForm = new FormData();
    docxForm.append(
      "file",
      new Blob([new Uint8Array(docxBuf)], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
      "guest-resume.docx"
    );
    const docxRes = await fetch(`${baseUrl}/resumes/analyze`, {
      method: "POST",
      body: docxForm,
    });
    assert.equal(docxRes.status, 200);
    const docxBody = await docxRes.json();
    assert.ok(docxBody.analysis.overallScore > 0);
    assert.ok(docxBody.analysis.extractedChars > 30);
  });
});
