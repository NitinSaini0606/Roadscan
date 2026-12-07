import { motion } from "framer-motion";
import { ScanSearch, Sparkles, Upload } from "lucide-react";

const steps = [
  { icon: Upload, number: "01", title: "Upload", text: "Add a road image from a phone, survey, or inspection workflow." },
  { icon: ScanSearch, number: "02", title: "Detect", text: "RoadScan looks for visible damage patterns in the image." },
  { icon: Sparkles, number: "03", title: "Prioritize", text: "Use clear labels and severity to decide what needs attention first." },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="section-shell scroll-mt-20 py-20 sm:py-28">
      <div className="max-w-2xl">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-white sm:text-4xl">From image to insight in three steps.</h2>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <motion.article key={step.number} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ delay: index * 0.08 }} className="glass-panel rounded-3xl p-7">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-300/10 text-amber-300"><Icon size={21} aria-hidden="true" /></span>
                <span className="font-heading text-sm font-bold text-slate-600">{step.number}</span>
              </div>
              <h3 className="mt-9 font-heading text-xl font-semibold text-white">{step.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-500">{step.text}</p>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}

export default HowItWorks;
