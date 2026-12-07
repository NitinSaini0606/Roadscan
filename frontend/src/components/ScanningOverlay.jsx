import { motion } from "framer-motion";
import { ScanLine } from "lucide-react";

function ScanningOverlay() {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden rounded-[1.35rem] bg-ink-950/75 backdrop-blur-sm">
      <motion.div
        initial={{ top: "5%" }}
        animate={{ top: "95%" }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute left-0 right-0 h-px bg-amber-300 shadow-[0_0_24px_5px_rgba(252,211,77,0.55)]"
      />
      <div className="relative flex flex-col items-center gap-3 text-center">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }} className="text-amber-300">
          <ScanLine size={30} aria-hidden="true" />
        </motion.div>
        <p className="font-heading text-lg font-semibold text-white">Scanning road surface</p>
        <p className="text-sm text-slate-400">Running the RoadScan model…</p>
      </div>
    </div>
  );
}

export default ScanningOverlay;
