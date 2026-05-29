import { motion } from 'framer-motion';
import { 
  Sparkles, Zap, Shield, Heart, ArrowRight
} from 'lucide-react';
import { Logo } from './Logo';
import { cn } from '../utils';

export const LandingPage = ({ onStartChat }: { onStartChat: () => void }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 lg:p-12 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
        className="text-center mb-16"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-6"
        >
          <motion.div
            animate={{ 
              rotate: [0, 5, -5, 0],
              scale: [1, 1.05, 1]
            }}
            transition={{ 
              duration: 4, 
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <Logo className="w-28 h-28 mx-auto" />
          </motion.div>
        </motion.div>
        
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-5xl md:text-7xl font-display font-bold tracking-tight text-black dark:text-white mb-6"
        >
          SCOUT<span className="opacity-20">AI</span>
        </motion.h1>
        
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="text-lg md:text-xl text-black/50 dark:text-white/50 max-w-2xl mx-auto font-medium leading-relaxed"
        >
          Sam's Conversational Oracle for Understanding Tech.
          <br />
          <span className="text-black/40 dark:text-white/40">
            Ask me anything about Samuvel's projects, skills, or creative journey.
          </span>
        </motion.p>
      </motion.div>

      <div className="max-w-md w-full">
        <motion.button
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.6 }}
          onClick={() => onStartChat()}
          className="group relative flex flex-col items-center p-12 bg-white dark:bg-neutral-950 border border-black/10 dark:border-white/10 rounded-[3rem] text-center transition-all hover:scale-[1.02] active:scale-[0.98] shadow-xl hover:shadow-2xl hover:shadow-black/10 dark:hover:shadow-white/10 w-full overflow-hidden"
        >
          <motion.div
            className="absolute inset-0 bg-gradient-to-br from-black/5 via-transparent to-white/5 dark:from-white/5 dark:via-transparent dark:to-black/5"
            initial={{ opacity: 0 }}
            whileHover={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          />
          
          <motion.div
            className="w-20 h-20 rounded-3xl bg-gradient-to-br from-black to-gray-800 dark:from-white dark:to-gray-200 flex items-center justify-center text-white dark:text-black mb-8 shadow-xl"
            whileHover={{ rotate: [0, -10, 10, 0] }}
            transition={{ duration: 0.5 }}
          >
            <Sparkles size={40} />
          </motion.div>
          
          <h3 className="text-2xl font-display font-black text-black dark:text-white mb-4 uppercase tracking-tight">
            Start a Conversation
          </h3>
          
          <p className="text-sm text-black/50 dark:text-white/50 leading-relaxed mb-8">
            I'd love to share Samuvel's creative work and professional journey with you.
          </p>
          
          <div className="flex items-center gap-3 text-sm font-bold uppercase tracking-widest text-black dark:text-white group-hover:gap-5 transition-all duration-300">
            <span>Get Started</span>
            <motion.div
              animate={{ x: [0, 5, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <ArrowRight size={18} />
            </motion.div>
          </div>
        </motion.button>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1, duration: 1 }}
        className="mt-20 flex flex-wrap justify-center gap-8 md:gap-16"
      >
        {[
          { icon: Zap, label: "Instant Response", color: "from-yellow-400 to-orange-400" },
          { icon: Shield, label: "Privacy First", color: "from-green-400 to-emerald-400" },
          { icon: Heart, label: "Made with Care", color: "from-pink-400 to-rose-400" },
        ].map((feature, i) => (
          <motion.div
            key={feature.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1 + i * 0.1 }}
            className="flex items-center gap-2 group cursor-default"
          >
            <motion.div
              className={cn(
                "w-8 h-8 rounded-xl bg-gradient-to-br flex items-center justify-center",
                feature.color
              )}
              whileHover={{ scale: 1.1, rotate: 5 }}
              transition={{ type: "spring", stiffness: 400 }}
            >
              <feature.icon size={16} className="text-white" />
            </motion.div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-black/40 dark:text-white/40 group-hover:text-black/60 dark:group-hover:text-white/60 transition-colors">
              {feature.label}
            </span>
          </motion.div>
        ))}
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
        className="mt-16 text-center"
      >
        <p className="text-[10px] text-black/30 dark:text-white/30 font-medium tracking-wide">
          Powered by Google's Gemini AI
        </p>
      </motion.div>
    </div>
  );
};
