import { motion } from 'framer-motion';

export const Logo = ({ className = "w-10 h-10" }: { className?: string }) => {
  return (
    <motion.div 
      className={`relative ${className}`}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
    >
      <div className="absolute inset-0 bg-black/5 dark:bg-white/5 blur-xl rounded-full animate-pulse-glow" />
      <svg 
        viewBox="0 0 100 100" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full h-full"
      >
        <rect x="20" y="20" width="60" height="60" rx="16" className="fill-black dark:fill-white" />
        <path 
          d="M40 45C40 42.2386 42.2386 40 45 40H55C57.7614 40 60 42.2386 60 45V55C60 57.7614 57.7614 60 55 60H45C42.2386 60 40 57.7614 40 55V45Z" 
          fill="currentColor" 
          className="text-white dark:text-black"
          fillOpacity="0.2"
        />
        <circle cx="40" cy="40" r="6" className="fill-white dark:fill-black" />
        <circle cx="60" cy="40" r="6" className="fill-white dark:fill-black" />
        <path 
          d="M35 65C35 65 42 72 50 72C58 72 65 65 65 65" 
          stroke="currentColor" 
          className="text-white dark:text-black"
          strokeWidth="4" 
          strokeLinecap="round" 
        />
        <motion.path
          d="M20 50H10M90 50H80M50 20V10M50 90V80"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="text-black/20 dark:text-white/20"
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      </svg>
    </motion.div>
  );
};
