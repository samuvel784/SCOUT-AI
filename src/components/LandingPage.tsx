import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, BookOpen, ShieldCheck, MessageSquare, FolderGit2 } from 'lucide-react';
import { Logo } from './Logo';

interface LandingPageProps {
  onStartChat: (prompt?: string) => void;
  starterPrompts: string[];
}

export const LandingPage = ({ onStartChat, starterPrompts }: LandingPageProps) => {
  return (
    <div className="flex-1 flex flex-col items-center px-5 py-5 sm:py-6 lg:py-8">
      {/* Wordmark: the logo mark stands in for the "O" in SCOUT. */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
        className="text-center"
      >
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          aria-label="SCOUT AI"
          className="flex items-center justify-center text-5xl sm:text-6xl md:text-7xl font-display font-bold tracking-tight text-black dark:text-white leading-none"
        >
          <span aria-hidden="true">SC</span>
          <Logo className="w-[1.14em] h-[1.14em] -mx-[0.06em] shrink-0" />
          <span aria-hidden="true">UT</span>
          <span aria-hidden="true" className="opacity-20">AI</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-2 text-sm sm:text-base md:text-lg text-black/55 dark:text-white/55 max-w-xl mx-auto font-medium leading-relaxed"
        >
          Sam&apos;s AI assistant for his projects and his story.
          <br />
          <span className="text-black/40 dark:text-white/40 text-xs sm:text-sm md:text-base">
            Ask about what Sam has built, the stack he works with, or how to reach him.
          </span>
        </motion.p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.5 }}
        className="w-full max-w-xl mt-5 sm:mt-6"
      >
        <button
          onClick={() => onStartChat()}
          className="group relative w-full flex items-center justify-between gap-4 p-4 sm:p-5 bg-white dark:bg-neutral-950 border border-black/10 dark:border-white/10 rounded-2xl sm:rounded-3xl text-left transition-all hover:scale-[1.01] active:scale-[0.99] shadow-xl hover:shadow-2xl hover:shadow-black/10 dark:hover:shadow-white/10 overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-black/[0.03] via-transparent to-transparent dark:from-white/[0.04]" />
          <div className="relative flex items-center gap-3.5">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-black dark:bg-white text-white dark:text-black flex items-center justify-center shadow-lg shrink-0">
              <MessageSquare size={20} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-black dark:text-white uppercase tracking-tight">Start a conversation</h3>
              <p className="text-[11px] sm:text-xs text-black/45 dark:text-white/45 mt-0.5">Ask anything about Sam and his work.</p>
            </div>
          </div>
          <ArrowRight size={19} className="relative shrink-0 text-black/40 dark:text-white/40 group-hover:translate-x-1 transition-transform" />
        </button>
      </motion.div>

      {starterPrompts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="w-full max-w-xl mt-4"
        >
          <p className="text-[9px] font-black uppercase tracking-widest text-black/30 dark:text-white/30 mb-2 px-1">Try asking</p>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {starterPrompts.map((prompt) => (
              <button
                key={prompt}
                onClick={() => onStartChat(prompt)}
                className="px-3 py-1.5 text-[11px] font-semibold rounded-full border border-black/10 dark:border-white/10 text-black/65 dark:text-white/65 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-all"
              >
                {prompt}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.55, duration: 0.7 }}
        className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2.5"
      >
        {[
          { icon: FolderGit2, label: 'Projects & work' },
          { icon: BookOpen, label: 'From Sam’s notes' },
          { icon: ShieldCheck, label: 'Private by design' },
        ].map((feature) => (
          <div key={feature.label} className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-black/5 dark:border-white/5 flex items-center justify-center">
              <feature.icon size={12} className="text-black/45 dark:text-white/45" />
            </div>
            <span className="text-[9px] font-bold uppercase tracking-widest text-black/40 dark:text-white/40">
              {feature.label}
            </span>
          </div>
        ))}
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="mt-4 flex items-center gap-1.5 text-[9px] text-black/25 dark:text-white/25 font-medium tracking-wide"
      >
        <Sparkles size={10} /> Powered by Google&apos;s Gemini AI
      </motion.p>
    </div>
  );
};
