import { useRef, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock3,
  Download,
  FileVideo,
  Gauge,
  LoaderCircle,
  PlayCircle,
  RefreshCcw,
  ScanLine,
  ShieldAlert,
  UploadCloud,
} from "lucide-react";

import { useVideoPrediction } from "../hooks/useVideoPrediction";

const DAMAGE_CLASSES = [
  ["D00", "Longitudinal cracks", "Longitudinal Crack", "text-sky-300"],
  ["D10", "Transverse cracks", "Transverse Crack", "text-emerald-300"],
  ["D20", "Alligator cracks", "Alligator Crack", "text-amber-300"],
  ["D40", "Potholes", "Pothole", "text-red-300"],
];

const SEVERITY_LEVELS = [
  ["High", "text-red-300", "bg-red-400"],
  ["Medium", "text-amber-300", "bg-amber-300"],
  ["Low", "text-sky-300", "bg-sky-400"],
  ["None", "text-emerald-300", "bg-emerald-400"],
];

function formatFileSize(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** unitIndex).toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function countFor(stats, code, label) {
  return stats?.counts?.[label] ?? stats?.counts?.[code] ?? 0;
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-black/10 p-4">
      <Icon size={17} className="text-amber-300" aria-hidden="true" />
      <p className="mt-3 font-heading text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{label}</p>
    </div>
  );
}

function VideoDetectionPanel() {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const {
    analyse,
    confidence,
    error,
    file,
    isLoading,
    previewUrl,
    reset,
    resultUrl,
    selectFile,
    setConfidence,
    stats,
  } = useVideoPrediction();

  const hasResult = Boolean(resultUrl && stats);
  const severityCounts = stats?.severity_counts || {};
  const tracking = stats?.tracking || {};
  const uniqueCounts = tracking.unique_counts || {};

  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_0.6fr]">
      <div
        aria-busy={isLoading}
        className={`glass-panel relative rounded-3xl p-2 transition-colors ${isDragging ? "border-amber-300/70 bg-amber-300/[0.06]" : ""}`}
        onDragEnter={() => setIsDragging(true)}
        onDragLeave={() => setIsDragging(false)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          selectFile(event.dataTransfer.files[0]);
        }}
      >
        <div className="relative min-h-[340px] rounded-[1.35rem] border border-dashed border-white/10 bg-ink-900/50 px-6 py-10 text-center">
          <div className="flex min-h-[280px] flex-col items-center justify-center">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-300">
              {file ? <FileVideo size={30} aria-hidden="true" /> : <UploadCloud size={30} aria-hidden="true" />}
            </div>
            <h3 className="font-heading text-xl font-semibold text-white">{file ? file.name : "Drop an MP4 video here"}</h3>
            <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">MP4 up to 100 MB. The complete video is processed by the RoadScan model.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button onClick={() => inputRef.current?.click()} type="button" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-ink-950 transition-transform hover:-translate-y-0.5">
                <FileVideo size={17} aria-hidden="true" />
                {file ? "Choose another video" : "Choose a video"}
              </button>
              {file && !isLoading && (
                <button onClick={reset} type="button" className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.04]">
                  <RefreshCcw size={17} aria-hidden="true" />
                  Scan another
                </button>
              )}
            </div>
            <input ref={inputRef} type="file" accept=".mp4,video/mp4" className="hidden" onChange={(event) => selectFile(event.target.files[0])} />
            {file && <p className="mt-5 text-xs font-medium text-slate-500">{formatFileSize(file.size)}</p>}
          </div>

          {previewUrl && !resultUrl && (
            <div className="mt-7 overflow-hidden rounded-2xl border border-white/10 bg-black/20 text-left">
              <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"><PlayCircle size={15} className="text-amber-300" aria-hidden="true" /> Video preview</div>
              <video src={previewUrl} controls muted preload="metadata" className="aspect-video max-h-[360px] w-full bg-black object-contain" />
            </div>
          )}

          {isLoading && (
            <div className="mt-7 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-left" role="status" aria-live="polite">
              <div className="flex items-center gap-3 text-sm font-semibold text-amber-200"><LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> Processing video…</div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Video processing in progress"><div className="h-full w-1/3 animate-pulse rounded-full bg-amber-300" /></div>
              <p className="mt-2 text-xs leading-5 text-slate-500">Progress is reported when the backend finishes processing; no percentage is estimated.</p>
            </div>
          )}

          {hasResult && (
            <div className="mt-7 overflow-hidden rounded-2xl border border-amber-300/20 bg-black/25 text-left shadow-xl shadow-black/20">
              <div className="flex flex-col justify-between gap-2 border-b border-white/[0.07] px-4 py-3 sm:flex-row sm:items-center">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400"><PlayCircle size={15} className="text-amber-300" aria-hidden="true" /> Annotated result</span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300"><CheckCircle2 size={14} aria-hidden="true" /> Ready to review</span>
              </div>
              <video src={resultUrl} controls preload="metadata" className="aspect-video max-h-[480px] w-full bg-black object-contain" />
            </div>
          )}
        </div>
      </div>

      <aside className="glass-panel rounded-3xl p-7">
        <div className="flex items-center justify-between gap-4"><p className="eyebrow">Video controls</p><ScanLine size={17} className="text-slate-500" aria-hidden="true" /></div>
        <label htmlFor="video-confidence" className="mt-8 block text-sm font-medium text-slate-300">Confidence threshold <span className="float-right font-heading font-bold text-amber-300">{confidence.toFixed(2)}</span></label>
        <input id="video-confidence" type="range" min="0.05" max="0.60" step="0.01" value={confidence} onChange={(event) => setConfidence(Number(event.target.value))} className="mt-4 w-full accent-amber-300" />
        <div className="mt-2 flex justify-between text-xs text-slate-600"><span>More detections</span><span>More certain</span></div>
        <button onClick={analyse} disabled={!file || isLoading} type="button" className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-300 px-5 py-3.5 text-sm font-bold text-ink-950 transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40" aria-busy={isLoading}>
          {isLoading ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <ScanLine size={17} aria-hidden="true" />}
          {isLoading ? "Processing Video…" : "Scan Video"}
        </button>
        <p className="mt-6 border-t border-white/[0.07] pt-6 text-sm leading-6 text-slate-500">RoadScan checks every readable frame and returns a playable annotated MP4 with frame-level detection statistics.</p>
        {error && <div role="alert" className="mt-7 flex gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 p-4 text-sm leading-6 text-red-200"><AlertCircle className="mt-0.5 shrink-0" size={18} aria-hidden="true" /><span>{error}</span></div>}
      </aside>

      {hasResult && (
        <section className="glass-panel rounded-3xl p-6 sm:p-7 lg:col-span-2" aria-labelledby="video-results-heading">
          <div className="flex flex-col justify-between gap-4 border-b border-white/[0.07] pb-6 sm:flex-row sm:items-end">
            <div><p className="eyebrow">Video analysis complete</p><h3 id="video-results-heading" className="mt-2 font-heading text-2xl font-bold text-white">Detection summary</h3><p className="mt-2 text-sm text-slate-500">Statistics reported by the RoadScan video-processing API.</p></div>
            <div className="flex flex-wrap gap-2">
              <a href={resultUrl} download="roadscan-annotated.mp4" className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-bold text-ink-950 transition-transform hover:-translate-y-0.5"><Download size={16} aria-hidden="true" />Download annotated video</a>
              <button onClick={reset} type="button" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-amber-300/40 hover:text-amber-300"><RefreshCcw size={16} aria-hidden="true" />Scan another video</button>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard icon={BarChart3} label="Frames processed" value={stats.frames_processed ?? 0} />
            <StatCard icon={ScanLine} label="Frame-level detections" value={stats.frame_detections ?? stats.detections ?? 0} />
            <StatCard icon={ShieldAlert} label="Overall severity" value={stats.severity || "Not provided"} />
            <StatCard icon={Clock3} label="Video processing time" value={`${Math.round(stats.processing_ms ?? 0)} ms`} />
          </div>

          <div className="mt-8 border-t border-white/[0.07] pt-7">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="eyebrow">ByteTrack statistics</p>
                <h4 className="mt-2 font-heading text-xl font-semibold text-white">Unique tracked objects</h4>
                <p className="mt-2 text-sm text-slate-500">Repeated detections of the same object across frames are counted once.</p>
              </div>
              <span className="rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-3 py-1.5 text-xs font-semibold text-amber-300">{tracking.tracker || "ByteTrack"}</span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard icon={ScanLine} label="Unique objects" value={tracking.unique_objects ?? 0} />
              <StatCard icon={BarChart3} label="Tracked detections" value={tracking.tracked_detections ?? 0} />
              <StatCard icon={Clock3} label="Frames with tracks" value={tracking.tracked_frames ?? 0} />
              <StatCard icon={Gauge} label="Max concurrent tracks" value={tracking.max_concurrent_tracks ?? 0} />
            </div>

            <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {DAMAGE_CLASSES.map(([code, label, backendLabel, color]) => (
                <div key={`unique-${code}`} className="rounded-2xl border border-white/[0.07] bg-black/10 px-4 py-3">
                  <div><span className={`font-heading text-sm font-bold ${color}`}>{code}</span><span className="ml-2 text-sm text-slate-400">{label}</span></div>
                  <div className="mt-3"><span className="block text-[10px] uppercase tracking-[0.12em] text-slate-600">Unique objects</span><span className="font-heading text-xl font-bold text-white">{uniqueCounts[backendLabel] ?? uniqueCounts[code] ?? 0}</span></div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="flex items-center gap-2"><Gauge size={17} className="text-amber-300" aria-hidden="true" /><h4 className="font-heading text-lg font-semibold text-white">Damage classes</h4></div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {DAMAGE_CLASSES.map(([code, label, backendLabel, color]) => <div key={code} className="rounded-2xl border border-white/[0.07] bg-black/10 px-4 py-3"><div><span className={`font-heading text-sm font-bold ${color}`}>{code}</span><span className="ml-2 text-sm text-slate-400">{label}</span></div><div className="mt-3"><span className="block text-[10px] uppercase tracking-[0.12em] text-slate-600">Frame detections</span><span className="font-heading text-xl font-bold text-white">{countFor(stats, code, backendLabel)}</span></div></div>)}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2"><ShieldAlert size={17} className="text-amber-300" aria-hidden="true" /><h4 className="font-heading text-lg font-semibold text-white">Severity distribution</h4></div>
              <div className="mt-4 space-y-3">
                {SEVERITY_LEVELS.map(([level, color, barColor]) => {
                  const count = severityCounts[level] ?? 0;
                  const total = stats.frame_detections ?? stats.detections ?? 0;
                  const width = total > 0 ? `${Math.min(100, (count / total) * 100)}%` : "0%";
                  return <div key={level}><div className="flex items-center justify-between gap-3 text-sm"><span className={color}>{level}</span><span className="text-right text-xs font-semibold text-slate-300">{count} frame{count === 1 ? "" : "s"}</span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${barColor}`} style={{ width }} /></div></div>;
                })}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default VideoDetectionPanel;
