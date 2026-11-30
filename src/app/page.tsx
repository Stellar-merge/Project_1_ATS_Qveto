import Navbar from "@/components/Navbar";
import ATSChecker from "@/components/ATSChecker";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#111317] flex flex-col selection:bg-[#05d686]/25 selection:text-[#05d686]">
      {/* Top Navigation */}
      <Navbar />

      {/* Main Container */}
      <main className="flex-1 max-w-[1180px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-12 flex flex-col">
        <ATSChecker />
      </main>

      {/* Footer subtle brand notes */}
      <footer className="w-full py-6 text-center text-xs text-slate-500">
        <p>© 2026 ATS. All rights reserved.</p>
      </footer>
    </div>
  );
}
