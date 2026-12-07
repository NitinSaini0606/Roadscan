import { useEffect, useState } from "react";
import { Activity, Menu, ScanLine, X } from "lucide-react";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [backendReady, setBackendReady] = useState(null);

  useEffect(() => {
    let mounted = true;
    fetch(`${import.meta.env.VITE_API_BASE_URL}/api/health`)
      .then((response) => {
        if (!response.ok) throw new Error("Health check failed");
        return response.json();
      })
      .then((payload) => {
        if (mounted) setBackendReady(payload.model_loaded === true);
      })
      .catch(() => {
        if (mounted) setBackendReady(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <header className="relative z-10 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
      <div className="section-shell flex min-h-20 items-center justify-between gap-6">
        <a href="#top" className="flex items-center gap-3" aria-label="RoadScan home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-ink-950 shadow-lg shadow-amber-400/20">
            <ScanLine size={21} strokeWidth={2.5} aria-hidden="true" />
          </span>
          <span className="font-heading text-lg font-bold tracking-tight">RoadScan</span>
        </a>

        <nav className="hidden items-center gap-8 text-sm text-slate-400 md:flex" aria-label="Primary navigation">
          <a className="transition-colors hover:text-white" href="#workspace">Detection</a>
          <a className="transition-colors hover:text-white" href="#how-it-works">How it works</a>
          <a className="transition-colors hover:text-white" href="#limitations">Limitations</a>
        </nav>

        <div className="flex items-center gap-3">
          <div className={`hidden items-center gap-2 rounded-full border px-3 py-2 text-xs sm:flex ${backendReady === false ? "border-red-400/20 bg-red-400/5 text-red-300" : "border-emerald-400/20 bg-emerald-400/5 text-emerald-300"}`}>
            <Activity size={14} aria-hidden="true" />
            <span>{backendReady === false ? "Backend offline" : backendReady === true ? "Model ready" : "Checking model"}</span>
          </div>
          <button className="rounded-lg border border-white/10 p-2 text-slate-400 md:hidden" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} type="button" onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav className="section-shell border-t border-white/[0.06] py-4 md:hidden" aria-label="Mobile navigation">
          <div className="flex flex-col gap-4 text-sm text-slate-400">
            <a className="transition-colors hover:text-white" href="#workspace" onClick={() => setMenuOpen(false)}>Detection</a>
            <a className="transition-colors hover:text-white" href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
            <a className="transition-colors hover:text-white" href="#limitations" onClick={() => setMenuOpen(false)}>Limitations</a>
          </div>
        </nav>
      )}
    </header>
  );
}

export default Navbar;
