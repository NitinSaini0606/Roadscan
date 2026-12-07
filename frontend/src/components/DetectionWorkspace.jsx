import { useEffect, useRef, useState } from "react";
import { AlertCircle, Camera, FileImage, FileVideo, ImagePlus, LoaderCircle, Clipboard, UploadCloud } from "lucide-react";

import { usePrediction } from "../hooks/usePrediction";
import DetectionResults from "./DetectionResults";
import ScanningOverlay from "./ScanningOverlay";
import VideoDetectionPanel from "./VideoDetectionPanel";

function DetectionWorkspace() {
  const inputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [mode, setMode] = useState("image");
  const { analyse, confidence, error, file, isLoading, previewUrl, result, selectFile, setConfidence } = usePrediction();

  useEffect(() => {
    function handlePaste(event) {
      const imageItem = [...(event.clipboardData?.items || [])].find((item) => item.type.startsWith("image/"));
      const imageBlob = imageItem?.getAsFile();
      if (imageBlob) {
        selectFile(new File([imageBlob], "pasted-road-image.png", { type: imageItem.type }));
      }
    }

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [selectFile]);

  return (
    <section id="workspace" className="section-shell scroll-mt-20 py-20 sm:py-28">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Detection workspace</p>
          <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-white sm:text-4xl">{mode === "video" ? "Scan a road video." : "Start with a road image."}</h2>
        </div>
        <p className="max-w-sm text-sm leading-6 text-slate-500">Choose an image or MP4 video, tune confidence, and send it to the live RoadScan model.</p>
      </div>

      <div className="mb-6 flex w-full max-w-md rounded-2xl border border-white/[0.08] bg-white/[0.035] p-1" role="tablist" aria-label="Detection type">
        <button type="button" role="tab" aria-selected={mode === "image"} onClick={() => setMode("image")} className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${mode === "image" ? "bg-amber-300 text-ink-950" : "text-slate-400 hover:text-white"}`}><ImagePlus size={16} aria-hidden="true" />Image Detection</button>
        <button type="button" role="tab" aria-selected={mode === "video"} onClick={() => setMode("video")} className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors ${mode === "video" ? "bg-amber-300 text-ink-950" : "text-slate-400 hover:text-white"}`}><FileVideo size={16} aria-hidden="true" />Video Detection</button>
      </div>

      {mode === "video" ? <VideoDetectionPanel /> : <div className="grid gap-5 lg:grid-cols-[1.4fr_0.6fr]">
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
          {isLoading && <ScanningOverlay />}
          <div className="relative flex min-h-[340px] flex-col items-center justify-center rounded-[1.35rem] border border-dashed border-white/10 bg-ink-900/50 px-6 py-12 text-center">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-300">
              {file ? <FileImage size={30} aria-hidden="true" /> : <UploadCloud size={30} aria-hidden="true" />}
            </div>
            <h3 className="font-heading text-xl font-semibold text-white">{file ? file.name : "Drop a road image here"}</h3>
            <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">JPG, PNG, or WEBP up to 10 MB. You can also paste an image from your clipboard.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button onClick={() => inputRef.current?.click()} type="button" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-ink-950 transition-transform hover:-translate-y-0.5">
              <ImagePlus size={17} aria-hidden="true" />
              {file ? "Choose another image" : "Choose an image"}
            </button>
            <button onClick={() => cameraInputRef.current?.click()} type="button" className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.04]"><Camera size={17} aria-hidden="true" />Camera</button>
            </div>
            <input ref={inputRef} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => selectFile(event.target.files[0])} />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => selectFile(event.target.files[0])} />
            {previewUrl && <img src={previewUrl} alt="Selected road preview" className="mt-6 max-h-32 rounded-xl border border-white/10 object-contain" />}
          </div>
        </div>

        <aside className="glass-panel rounded-3xl p-7">
          <div className="flex items-center justify-between gap-4"><p className="eyebrow">Analysis controls</p><Clipboard size={17} className="text-slate-500" aria-hidden="true" /></div>
          <label htmlFor="confidence" className="mt-8 block text-sm font-medium text-slate-300">Confidence threshold <span className="float-right font-heading font-bold text-amber-300">{confidence.toFixed(2)}</span></label>
          <input id="confidence" type="range" min="0.05" max="0.60" step="0.01" value={confidence} onChange={(event) => setConfidence(Number(event.target.value))} className="mt-4 w-full accent-amber-300" />
          <div className="mt-2 flex justify-between text-xs text-slate-600"><span>More detections</span><span>More certain</span></div>
          <button onClick={analyse} disabled={!file || isLoading} type="button" className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-300 px-5 py-3.5 text-sm font-bold text-ink-950 transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40" aria-busy={isLoading}>
            {isLoading ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <ImagePlus size={17} aria-hidden="true" />}
            {isLoading ? "Analysing..." : "Analyse image"}
          </button>
          <div className="mt-8 border-t border-white/[0.07] pt-7">
          <p className="eyebrow">What happens next</p>
          <div className="mt-8 space-y-7">
            <div>
              <p className="font-heading text-3xl font-bold text-amber-300">01</p>
              <p className="mt-2 text-sm leading-6 text-slate-400">Your image is prepared for the RoadScan model.</p>
            </div>
            <div className="border-t border-white/[0.07] pt-7">
              <p className="font-heading text-3xl font-bold text-amber-300">02</p>
              <p className="mt-2 text-sm leading-6 text-slate-400">Damage classes and locations are identified.</p>
            </div>
            <div className="border-t border-white/[0.07] pt-7">
              <p className="font-heading text-3xl font-bold text-amber-300">03</p>
              <p className="mt-2 text-sm leading-6 text-slate-400">A severity summary helps prioritize review.</p>
            </div>
          </div>
          </div>
          {error && <div role="alert" className="mt-7 flex gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 p-4 text-sm leading-6 text-red-200"><AlertCircle className="mt-0.5 shrink-0" size={18} aria-hidden="true" /><span>{error}</span></div>}
        </aside>
      </div>}
      {result && <DetectionResults originalUrl={previewUrl} result={result} />}
    </section>
  );
}

export default DetectionWorkspace;
