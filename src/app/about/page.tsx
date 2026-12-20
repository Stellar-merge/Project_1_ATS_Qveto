import Link from "next/link";
import Navbar from "@/components/Navbar";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#111317] flex flex-col selection:bg-[#05d686]/25 selection:text-[#05d686]">
      <Navbar />

      <main className="flex-1 max-w-[1180px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16">
        <div className="bg-[#181a20] rounded-[26px] border border-white/[0.08] p-6 sm:p-10 shadow-[0_12px_45px_rgba(0,0,0,0.5)]">
          <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-[#05d686]/10 text-[#05d686] border border-[#05d686]/25 mb-4">
            Smart Recruitment &amp; ATS
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            About ATS Qveto
          </h1>
          <p className="text-slate-400 text-sm mt-3 leading-relaxed max-w-3xl">
            ATS Qveto centralizes the entire hiring lifecycle—from job
            publication and candidate resume submission to structured interview
            scheduling, offer letters, onboarding checklists, and hiring
            analytics—with server-enforced role-based access control.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-8">
            <div className="bg-[#1c1f26] border border-white/[0.07] rounded-2xl p-6">
              <h2 className="text-base font-bold text-white mb-2">
                Candidate Experience
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Upload resumes privately, check ATS readiness, apply to open
                roles, and track live application stages and offers.
              </p>
            </div>
            <div className="bg-[#1c1f26] border border-white/[0.07] rounded-2xl p-6">
              <h2 className="text-base font-bold text-white mb-2">
                HR &amp; Hiring Teams
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Manage job openings, advance candidates through auditable
                pipeline stages, schedule interviews, and issue offers.
              </p>
            </div>
            <div className="bg-[#1c1f26] border border-white/[0.07] rounded-2xl p-6">
              <h2 className="text-base font-bold text-white mb-2">
                Platform Administration
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Oversee user roles, company configuration, notification logs,
                and platform-wide hiring analytics.
              </p>
            </div>
          </div>

          <div className="mt-8">
            <Link
              href="/"
              className="inline-flex items-center bg-[#05d686] hover:bg-[#04be77] text-[#0d1410] font-semibold text-sm px-5 py-2.5 rounded-xl transition-all"
            >
              Back to Resume Checker
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
