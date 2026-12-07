import { AlertTriangle, Cpu, Eye } from "lucide-react";

function Limitations() {
  return (
    <section id="limitations" className="section-shell scroll-mt-20 pb-20 sm:pb-28">
      <div className="rounded-[2rem] border border-amber-300/15 bg-gradient-to-br from-amber-300/[0.1] via-ink-900/80 to-ink-900/80 p-7 sm:p-10">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-300/10 text-amber-300"><AlertTriangle size={23} aria-hidden="true" /></div>
            <p className="eyebrow mt-7">Know the context</p>
            <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-white">AI supports inspection. It does not replace it.</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.07] bg-black/10 p-5"><Eye size={19} className="text-amber-300" aria-hidden="true" /><p className="mt-5 text-sm leading-6 text-slate-400">Image quality, angle, and lighting affect what can be seen.</p></div>
            <div className="rounded-2xl border border-white/[0.07] bg-black/10 p-5"><Cpu size={19} className="text-amber-300" aria-hidden="true" /><p className="mt-5 text-sm leading-6 text-slate-400">Predictions should be reviewed by people with road expertise.</p></div>
            <div className="rounded-2xl border border-white/[0.07] bg-black/10 p-5"><AlertTriangle size={19} className="text-amber-300" aria-hidden="true" /><p className="mt-5 text-sm leading-6 text-slate-400">Use severity as a guide for prioritization, not a final decision.</p></div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Limitations;
