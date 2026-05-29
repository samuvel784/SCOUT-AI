import { memo } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';

export const TypingIndicator = memo(({ isUsingTool = false }: { isUsingTool?: boolean }) => {
  const dots = [
    { delay: 0 },
    { delay: 0.15 },
    { delay: 0.3 },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.95 }}
      transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      className="flex items-center gap-3 px-4 py-3"
    >
      <motion.div
        animate={{ 
          scale: [1, 1.1, 1],
          rotate: [0, 5, -5, 0]
        }}
        transition={{ 
          duration: 2, 
          repeat: Infinity,
          ease: "easeInOut"
        }}
        className="w-8 h-8 rounded-xl bg-gradient-to-br from-black/5 to-white/5 dark:from-white/10 dark:to-black/10 border border-black/10 dark:border-white/10 flex items-center justify-center"
      >
        <Sparkles size={14} className="text-black/40 dark:text-white/40" />
      </motion.div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-black/50 dark:text-white/50">
            SCOUT AI
          </span>
          {isUsingTool && (
            <motion.span
              initial={{ opacity: 0, x: -5 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-[9px] px-2 py-0.5 bg-green-500/10 text-green-600 dark:text-green-400 rounded-full font-medium"
            >
              Searching knowledge base...
            </motion.span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {dots.map((dot, i) => (
            <motion.span
              key={i}
              animate={{
                y: [0, -6, 0],
                opacity: [0.4, 1, 0.4],
                scale: [0.8, 1.2, 0.8],
              }}
              transition={{
                duration: 1,
                repeat: Infinity,
                delay: dot.delay,
                ease: "easeInOut",
              }}
              className="w-2 h-2 rounded-full bg-gradient-to-br from-black/30 to-black/50 dark:from-white/30 dark:to-white/50"
            />
          ))}
          <motion.span
            animate={{ opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            className="text-[10px] text-black/30 dark:text-white/30 ml-1 font-medium"
          >
            typing
          </motion.span>
        </div>
      </div>
    </motion.div>
  );
});

TypingIndicator.displayName = 'TypingIndicator';
