import { ScanLine } from "lucide-react";

function Footer() {
  return (
    <footer className="border-t border-white/[0.06]">
      <div className="section-shell flex flex-col gap-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-slate-300"><ScanLine size={16} className="text-amber-300" aria-hidden="true" /><span className="font-heading font-semibold">RoadScan</span></div>
        <p>Built for clearer roads and better decisions.</p>
        <p>Stage 7 · Quality assurance</p>
      </div>
    </footer>
  );
}

export default Footer;
