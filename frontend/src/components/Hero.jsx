import { motion } from "framer-motion";
import { ArrowDown, ArrowUpRight, ShieldCheck } from "lucide-react";

function Hero() {
  return (
    <section id="top" className="relative">
      <div className="hero-grid absolute inset-0 opacity-50" aria-hidden="true" />
      <div className="section-shell relative flex min-h-[620px] items-center py-24 lg:min-h-[680px]">
        <div className="max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-7 inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/[0.07] px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-300"
          >
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Road intelligence, made clear</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08 }}
            className="max-w-4xl font-heading text-5xl font-bold leading-[0.98] tracking-[-0.045em] text-white sm:text-6xl lg:text-8xl"
          >
            See the road
            <span className="block text-amber-300">before it slows you down.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.16 }}
            className="mt-8 max-w-2xl text-base leading-7 text-slate-400 sm:text-lg"
          >
            RoadScan uses computer vision to help teams spot road damage faster, understand its severity, and make better maintenance decisions.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.24 }}
            className="mt-10 flex flex-wrap items-center gap-4"
          >
            <a href="#workspace" className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-3.5 text-sm font-bold text-ink-950 shadow-xl shadow-amber-300/15 transition-transform hover:-translate-y-0.5">
              Scan an image
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
            <a href="#how-it-works" className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-5 py-3.5 text-sm font-semibold text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.04]">
              See how it works
              <ArrowDown size={16} aria-hidden="true" />
            </a>
          </motion.div>
        </div>
        <div className="pointer-events-none absolute -right-36 top-24 hidden h-96 w-96 rounded-full bg-amber-300/10 blur-3xl lg:block" aria-hidden="true" />
      </div>
    </section>
  );
}

export default Hero;
