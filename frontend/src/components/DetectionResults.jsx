import { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, CircleAlert, Crosshair, Download, Gauge } from "lucide-react";

import ComparisonViewer from "./ComparisonViewer";

const severityStyles = {
  High: "border-red-400/20 bg-red-400/10 text-red-300",
  Medium: "border-amber-300/20 bg-amber-300/10 text-amber-300",
  Low: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  None: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
};

function DetectionResults({ originalUrl, result }) {
  const annotatedImage = `data:image/jpeg;base64,${result.annotated_image}`;
  const detections = result.detections || [];
  const counts = result.counts || {};
  const [activeIndex, setActiveIndex] = useState(null);
  const severityClass = severityStyles[result.severity] || severityStyles.None;

  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="mt-6">
      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <ComparisonViewer originalUrl={originalUrl} annotatedUrl={annotatedImage} detections={detections} activeIndex={activeIndex} />
        <div className="glass-panel rounded-3xl p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Analysis complete</p>
            <h3 className="mt-2 font-heading text-2xl font-bold text-white">Detection summary</h3>
          </div>
          <CheckCircle2 className="text-emerald-300" size={22} aria-hidden="true" />
        </div>
        <div className={`mt-6 inline-flex rounded-full border px-3 py-1.5 text-sm font-semibold ${severityClass}`}>
          Severity: {result.severity}
        </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/[0.07] bg-black/10 p-4"><Crosshair size={17} className="text-amber-300" aria-hidden="true" /><p className="mt-3 font-heading text-2xl font-bold text-white">{detections.length}</p><p className="text-xs text-slate-500">Total damage</p></div>
          <div className="rounded-2xl border border-white/[0.07] bg-black/10 p-4"><Gauge size={17} className="text-amber-300" aria-hidden="true" /><p className="mt-3 font-heading text-2xl font-bold text-white">{Math.round(result.inference_ms)}<span className="ml-1 text-sm font-medium text-slate-500">ms</span></p><p className="text-xs text-slate-500">Inference time</p></div>
        </div>
        <div className="mt-6 border-t border-white/[0.07] pt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Detected classes</p>
          {Object.keys(counts).length > 0 ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {Object.entries(counts).map(([label, count]) => <div key={label} className="rounded-xl border border-white/[0.07] bg-black/10 px-3 py-2.5 text-sm"><span className="block truncate text-slate-400">{label}</span><span className="font-heading text-lg font-bold text-white">{count}</span></div>)}
            </div>
          ) : <div className="mt-3 flex gap-3 rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.06] p-4"><CircleAlert className="mt-0.5 shrink-0 text-emerald-300" size={18} aria-hidden="true" /><p className="text-sm leading-6 text-emerald-100">Clear road ahead. No damage was detected in this image.</p></div>}
        </div>
      </div>
      </div>
      {detections.length > 0 && <div className="glass-panel mt-5 rounded-3xl p-7">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="eyebrow">Detection list</p><h3 className="mt-2 font-heading text-2xl font-bold text-white">Review each finding</h3></div><a href={annotatedImage} download="roadscan-annotated.jpg" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-amber-300/40 hover:text-amber-300"><Download size={16} aria-hidden="true" />Download annotated image</a></div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {detections.map((detection, index) => { const percentage = Math.round(detection.confidence * 100); const isActive = index === activeIndex; return <button key={`${detection.class}-${index}`} type="button" aria-pressed={isActive} onMouseEnter={() => setActiveIndex(index)} onFocus={() => setActiveIndex(index)} onClick={() => setActiveIndex(isActive ? null : index)} className={`rounded-2xl border p-4 text-left transition-colors ${isActive ? "border-amber-300/50 bg-amber-300/[0.08]" : "border-white/[0.07] bg-black/10 hover:border-white/20"}`}><div className="flex items-center justify-between gap-3"><span className="truncate font-semibold text-slate-200">{detection.label}</span><span className="shrink-0 font-heading text-sm font-bold text-amber-300">{percentage}%</span></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-amber-300 transition-all" style={{ width: `${percentage}%` }} /></div><p className="mt-3 text-xs text-slate-500">Class {detection.class} · Box {Math.round(detection.box.x1)}, {Math.round(detection.box.y1)} to {Math.round(detection.box.x2)}, {Math.round(detection.box.y2)}</p></button>; })}
        </div>
      </div>}
      {detections.length === 0 && <div className="glass-panel mt-5 flex flex-col items-center rounded-3xl p-8 text-center"><CircleAlert size={25} className="text-emerald-300" aria-hidden="true" /><h3 className="mt-4 font-heading text-xl font-semibold text-white">No damage found this time</h3><p className="mt-2 max-w-md text-sm leading-6 text-slate-500">The model found no road damage above the selected confidence threshold. You can try a clearer image or a lower threshold.</p><a href={annotatedImage} download="roadscan-annotated.jpg" className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-amber-300/40 hover:text-amber-300"><Download size={16} aria-hidden="true" />Download annotated image</a></div>}
    </motion.div>
  );
}

export default DetectionResults;
