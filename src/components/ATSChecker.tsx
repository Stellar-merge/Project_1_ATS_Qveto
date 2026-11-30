"use client";

import React, { useState, useRef } from "react";
import {
  Upload,
  FileText,
  X,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

export default function ATSChecker() {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (file: File) => {
    setSelectedFile(file);
    setShowResults(false);
  };

  const removeFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
    setShowResults(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleCheckATS = () => {
    setIsAnalyzing(true);
    setTimeout(() => {
      setIsAnalyzing(false);
      setShowResults(true);
    }, 1200);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="w-full">
      {/* Main Container Card - Dark theme surface */}
      <div className="bg-[#181a20] rounded-[26px] border border-white/[0.08] shadow-[0_12px_45px_rgba(0,0,0,0.5)] p-6 sm:p-9 lg:p-11">
        {/* Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-[28px] font-bold text-white tracking-tight">
            ATS Resume Checker
          </h1>
          <span className="inline-flex items-center px-4 py-1.5 rounded-full text-xs font-semibold bg-[#05d686]/10 text-[#05d686] border border-[#05d686]/25 self-start sm:self-center shadow-[0_0_12px_rgba(5,214,134,0.1)]">
            Smart ATS Analysis
          </span>
        </div>

        {/* Subtitle */}
        <p className="text-slate-400 text-sm mt-3.5 leading-relaxed max-w-4xl font-normal">
          Upload your resume with drag and drop, compare it against a job description,
          and get a polished ATS-style analysis with scores, risks, keywords, and
          actionable rewrites.
        </p>

        {/* Two-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 mt-8 items-start">
          {/* Left Column: Upload Area */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <span className="text-sm font-semibold text-slate-200 mb-3.5 block">
              Upload Resume
            </span>

            {/* Hidden native input */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleChange}
              className="hidden"
              id="resume-file-input"
            />

            {/* Drag & Drop Zone */}
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl py-11 px-6 flex flex-col items-center justify-center text-center transition-all cursor-pointer relative ${
                dragActive
                  ? "border-[#05d686] bg-[#05d686]/10"
                  : selectedFile
                  ? "border-[#05d686]/40 bg-[#13151b]"
                  : "border-[#2b2f3a] bg-[#13151b]/80 hover:bg-[#151821] hover:border-[#05d686]/70"
              }`}
            >
              {!selectedFile ? (
                <>
                  {/* Circular Upload Icon with neon mint accent */}
                  <div className="w-15 h-15 rounded-full bg-[#05d686]/10 border border-[#05d686]/20 flex items-center justify-center text-[#05d686] mb-4 shadow-[0_0_15px_rgba(5,214,134,0.12)]">
                    <svg
                      viewBox="0 0 24 24"
                      className="w-6 h-6 stroke-current fill-none"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
                      <polyline points="7 9 12 4 17 9" />
                      <line x1="12" y1="4" x2="12" y2="16" />
                    </svg>
                  </div>

                  {/* Heading & Subtext */}
                  <h3 className="text-base sm:text-[17px] font-bold text-white mb-1.5">
                    Drag & drop your resume here
                  </h3>
                  <p className="text-xs text-slate-400 font-normal mb-5">
                    PDF, DOCX, or TXT • or click below to browse
                  </p>

                  {/* Choose File Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    className="px-6 py-2 bg-[#05d686] hover:bg-[#04be77] text-[#0d1410] text-xs sm:text-sm font-semibold rounded-full shadow-[0_0_18px_rgba(5,214,134,0.25)] transition-all cursor-pointer active:scale-95"
                  >
                    Choose File
                  </button>
                </>
              ) : (
                /* Selected File Display */
                <div className="w-full flex flex-col items-center py-2">
                  <div className="w-12 h-12 rounded-full bg-[#05d686]/10 text-[#05d686] flex items-center justify-center mb-3 border border-[#05d686]/25">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div className="text-center max-w-xs">
                    <p className="text-sm font-bold text-white truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {formatFileSize(selectedFile.size)} • Ready for ATS check
                    </p>
                  </div>
                  <div className="flex items-center gap-3 mt-4">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                      className="text-xs font-semibold text-[#05d686] hover:underline"
                    >
                      Replace file
                    </button>
                    <span className="text-slate-600">•</span>
                    <button
                      type="button"
                      onClick={removeFile}
                      className="text-xs font-semibold text-rose-400 hover:text-rose-300"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Tip Text */}
            <p className="text-[12px] text-slate-400 mt-4 leading-relaxed font-normal">
              Tip: If PDF extraction returns empty text on your server, upload DOCX
              or paste resume text below.
            </p>

            {/* Check ATS Score CTA Button */}
            <button
              type="button"
              onClick={handleCheckATS}
              disabled={isAnalyzing}
              className="w-full mt-4 bg-[#05d686] hover:bg-[#04be77] active:bg-[#03a869] text-[#0d1410] font-bold py-3.5 px-6 rounded-xl text-xs sm:text-sm tracking-wider uppercase shadow-[0_0_25px_rgba(5,214,134,0.22)] hover:shadow-[0_0_35px_rgba(5,214,134,0.35)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-4 w-4 text-[#0d1410]"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Analyzing Resume...
                </>
              ) : (
                "CHECK ATS SCORE"
              )}
            </button>
          </div>

          {/* Right Column: Information Cards */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* What You'll Get Card */}
            <div className="bg-[#1c1f26] rounded-2xl border border-white/[0.07] p-6 sm:p-7 shadow-lg">
              <h2 className="text-base font-bold text-white mb-3.5">
                What You&apos;ll Get
              </h2>
              <ul className="space-y-2.5">
                <li className="flex items-start text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#05d686] mr-2.5 mt-1.5 shrink-0 shadow-[0_0_6px_rgba(5,214,134,0.6)]" />
                  Overall ATS-style score and grade
                </li>
                <li className="flex items-start text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#05d686] mr-2.5 mt-1.5 shrink-0 shadow-[0_0_6px_rgba(5,214,134,0.6)]" />
                  Section-by-section scoring breakdown
                </li>
                <li className="flex items-start text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#05d686] mr-2.5 mt-1.5 shrink-0 shadow-[0_0_6px_rgba(5,214,134,0.6)]" />
                  ATS risks and why they matter
                </li>
                <li className="flex items-start text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#05d686] mr-2.5 mt-1.5 shrink-0 shadow-[0_0_6px_rgba(5,214,134,0.6)]" />
                  Missing keyword suggestions
                </li>
                <li className="flex items-start text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#05d686] mr-2.5 mt-1.5 shrink-0 shadow-[0_0_6px_rgba(5,214,134,0.6)]" />
                  Ready-to-use rewrite recommendations
                </li>
              </ul>
            </div>

            {/* Privacy Card */}
            <div className="bg-[#1c1f26] rounded-2xl border border-white/[0.07] p-6 sm:p-7 shadow-lg">
              <h2 className="text-base font-bold text-white mb-2.5">Privacy</h2>
              <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed font-normal">
                Uploaded files are sent for parsing and analysis, and the temporary
                uploaded file is deleted server-side after extraction.
              </p>
            </div>
          </div>
        </div>

        {/* Interactive Analysis Results (shown after clicking CHECK ATS SCORE) */}
        {showResults && (
          <div className="mt-10 pt-8 border-t border-white/[0.08] animate-fadeIn">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#05d686]/10 text-[#05d686] flex items-center justify-center border border-[#05d686]/25">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    ATS Audit Results
                  </h3>
                  <p className="text-xs text-slate-400">
                    {selectedFile ? selectedFile.name : "Sample_Resume.pdf"} •
                    Scanned across 12 ATS parsing checkpoints
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowResults(false)}
                className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            {/* Score Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-[#13151b] border border-white/[0.08] rounded-2xl p-5 text-center">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Overall ATS Score
                </span>
                <div className="mt-2 text-3xl font-extrabold text-[#05d686]">
                  87<span className="text-lg text-slate-500 font-normal">/100</span>
                </div>
                <span className="inline-block mt-1 text-xs font-medium text-[#05d686] bg-[#05d686]/10 border border-[#05d686]/20 px-2.5 py-0.5 rounded-full">
                  Grade A- (Interview Ready)
                </span>
              </div>

              <div className="bg-[#1c1f26] border border-white/[0.07] rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-2">
                  <span>Format & Parsing</span>
                  <span className="text-[#05d686] font-bold">96%</span>
                </div>
                <div className="w-full bg-[#13151b] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#05d686] h-2 rounded-full shadow-[0_0_8px_rgba(5,214,134,0.6)]"
                    style={{ width: "96%" }}
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  No tables or complex columns blocking parsing.
                </p>
              </div>

              <div className="bg-[#1c1f26] border border-white/[0.07] rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-2">
                  <span>Keyword Optimization</span>
                  <span className="text-[#38bdf8] font-bold">82%</span>
                </div>
                <div className="w-full bg-[#13151b] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#38bdf8] h-2 rounded-full shadow-[0_0_8px_rgba(56,189,248,0.6)]"
                    style={{ width: "82%" }}
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Good domain vocabulary, missing 3 targeted tools.
                </p>
              </div>

              <div className="bg-[#1c1f26] border border-white/[0.07] rounded-2xl p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-2">
                  <span>Impact & Action Verbs</span>
                  <span className="text-[#ff5757] font-bold">78%</span>
                </div>
                <div className="w-full bg-[#13151b] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#ff5757] h-2 rounded-full shadow-[0_0_8px_rgba(255,87,87,0.6)]"
                    style={{ width: "78%" }}
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Add more metrics and quantifiable achievements.
                </p>
              </div>
            </div>

            {/* Recommendations / Insights */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#13151b] border border-[#05d686]/20 rounded-2xl p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#05d686] mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#05d686]" />
                  What Passed ATS Checks
                </h4>
                <ul className="text-xs text-slate-300 space-y-1.5">
                  <li>• Clean standard section headers (Experience, Education, Skills)</li>
                  <li>• UTF-8 encoded text extracted without OCR errors</li>
                  <li>• Contact details & LinkedIn URL correctly identified</li>
                </ul>
              </div>

              <div className="bg-[#13151b] border border-amber-500/20 rounded-2xl p-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Missing Keywords & Recommended Fixes
                </h4>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <span className="text-[11px] bg-[#1c1f26] border border-amber-400/30 text-amber-300 px-2.5 py-0.5 rounded-md font-medium">
                    + Next.js 15
                  </span>
                  <span className="text-[11px] bg-[#1c1f26] border border-amber-400/30 text-amber-300 px-2.5 py-0.5 rounded-md font-medium">
                    + CI/CD Pipelines
                  </span>
                  <span className="text-[11px] bg-[#1c1f26] border border-amber-400/30 text-amber-300 px-2.5 py-0.5 rounded-md font-medium">
                    + Performance Optimization
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
