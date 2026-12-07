import { useState } from "react";
import { MoveHorizontal } from "lucide-react";

const classColors = {
  "Longitudinal Crack": "#3b82f6",
  "Transverse Crack": "#10b981",
  "Alligator Crack": "#f59e0b",
  Pothole: "#ef4444",
};

function ComparisonViewer({ originalUrl, annotatedUrl, detections, activeIndex }) {
  const [split, setSplit] = useState(50);
  const [imageSize, setImageSize] = useState({ width: 1, height: 1 });

  function boxStyle(box) {
    return {
      left: `${(box.x1 / imageSize.width) * 100}%`,
      top: `${(box.y1 / imageSize.height) * 100}%`,
      width: `${((box.x2 - box.x1) / imageSize.width) * 100}%`,
      height: `${((box.y2 - box.y1) / imageSize.height) * 100}%`,
    };
  }

  return (
    <div className="glass-panel overflow-hidden rounded-3xl p-2">
      <div className="relative overflow-hidden rounded-[1.35rem] bg-ink-900">
        <img src={originalUrl} alt="Original road image" className="block h-auto w-full" />
        <img
          src={annotatedUrl}
          alt="Annotated RoadScan result"
          onLoad={(event) => setImageSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
          className="pointer-events-none absolute inset-0 h-full w-full object-fill"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        />
        <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-between px-4 text-[10px] font-bold uppercase tracking-[0.16em] text-white drop-shadow-md">
          <span className="rounded-full bg-black/50 px-2.5 py-1">Annotated</span>
          <span className="rounded-full bg-black/50 px-2.5 py-1">Original</span>
        </div>
        <div className="pointer-events-none absolute inset-0">
          {detections.map((detection, index) => {
            const isActive = index === activeIndex;
            const color = classColors[detection.label] || "#94a3b8";
            return <div key={`${detection.class}-${index}`} className="absolute rounded-sm transition-all" style={{ ...boxStyle(detection.box), border: `${isActive ? 3 : 1}px solid ${color}`, boxShadow: isActive ? `0 0 0 3px ${color}55, 0 0 22px ${color}99` : "none", opacity: isActive ? 1 : 0.65 }} />;
          })}
        </div>
        <div className="absolute bottom-4 left-1/2 flex w-[min(90%,420px)] -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 bg-ink-950/85 px-4 py-2 backdrop-blur-md">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">Original</span>
          <input aria-label="Comparison position" type="range" min="0" max="100" value={split} onChange={(event) => setSplit(Number(event.target.value))} className="w-full accent-amber-300" />
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-amber-300">Result</span>
          <MoveHorizontal size={15} className="shrink-0 text-slate-500" aria-hidden="true" />
        </div>
      </div>
      <p className="px-3 pb-2 pt-3 text-xs text-slate-500">Drag the slider to compare the original image with the model annotation. Select a detection below to highlight it.</p>
    </div>
  );
}

export default ComparisonViewer;
