import { useState, useRef, useCallback } from 'react';
import TextareaAutosize from 'react-textarea-autosize';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Square } from 'lucide-react';
import { cn } from '../utils';

interface ChatInputProps {
  onSend: (content: string) => void;
  onStop: () => void;
  isLoading: boolean;
  isUsingTool?: boolean;
}

const MAX_CHARACTERS = 4000;

export const ChatInput = ({ onSend, onStop, isLoading, isUsingTool }: ChatInputProps) => {
  const [input, setInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = useCallback(() => {
    if (!input.trim() || isLoading || input.length > MAX_CHARACTERS) return;
    onSend(input.trim());
    setInput('');
    textareaRef.current?.focus();
  }, [input, isLoading, onSend]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const characterCount = input.length;
  const isOverLimit = characterCount > MAX_CHARACTERS;
  const isNearLimit = characterCount > MAX_CHARACTERS * 0.9;

  return (
    <div className="p-4 lg:p-6 bg-white dark:bg-black border-t border-black/5 dark:border-white/5">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-end px-2">
          <AnimatePresence>
            {isUsingTool && (
              <motion.div
                initial={{ opacity: 0, x: 10, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 10, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-green-500/10 to-emerald-500/10 dark:from-green-500/20 dark:to-emerald-500/20 text-green-600 dark:text-green-400 rounded-full border border-green-500/20 shadow-sm"
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                  className="w-1.5 h-1.5 rounded-full bg-green-500"
                />
                <span className="text-[9px] font-semibold uppercase tracking-wider">Searching</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-black/5 via-black/10 to-black/5 dark:from-white/5 dark:via-white/10 dark:to-white/5 rounded-[2.5rem] opacity-0 group-focus-within:opacity-100 blur-xl transition-all duration-500" />
          
          <div className="relative flex items-end gap-3 bg-gradient-to-b from-white via-white to-black/5 dark:from-black dark:via-black dark:to-white/5 border border-black/10 dark:border-white/10 focus-within:border-black/30 dark:focus-within:border-white/30 p-2.5 transition-all duration-300 shadow-lg shadow-black/5 dark:shadow-none rounded-[2rem]">
            <TextareaAutosize
              ref={textareaRef}
              minRows={1}
              maxRows={8}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Feel free to ask me anything about Samuvel's work..."
              className={cn(
                "flex-1 bg-transparent px-4 py-2.5 focus:outline-none font-medium resize-none scrollbar-hide text-[15px] leading-relaxed",
                isOverLimit 
                  ? "placeholder:text-red-400/50 text-red-500" 
                  : "placeholder:text-black/25 dark:placeholder:text-white/25 text-black dark:text-white"
              )}
              disabled={isLoading}
              aria-label="Message input"
            />
            
            <div className="flex items-center gap-2 pb-1 pr-1">
              {isLoading ? (
                <motion.button
                  onClick={onStop}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="p-3 rounded-full transition-all shadow-md text-white dark:text-black bg-gradient-to-br from-black to-gray-800 dark:from-white dark:to-gray-200 hover:shadow-lg hover:shadow-black/20 dark:hover:shadow-white/20"
                  title="Stop AI"
                  aria-label="Stop AI response"
                >
                  <Square size={18} fill="currentColor" />
                </motion.button>
              ) : (
                <motion.button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading || isOverLimit}
                  whileHover={input.trim() && !isOverLimit ? { scale: 1.05 } : {}}
                  whileTap={input.trim() && !isOverLimit ? { scale: 0.95 } : {}}
                  className={cn(
                    "p-3 rounded-full transition-all shadow-md",
                    !input.trim() || isLoading || isOverLimit 
                      ? 'text-black/20 dark:text-white/20 bg-black/5 dark:bg-white/5 cursor-not-allowed' 
                      : 'text-white dark:text-black bg-gradient-to-br from-black to-gray-800 dark:from-white dark:to-gray-200 hover:shadow-lg hover:shadow-black/20 dark:hover:shadow-white/20'
                  )}
                  title="Send Message"
                  aria-label="Send message"
                >
                  <Send size={18} />
                </motion.button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-4">
          
          <AnimatePresence>
            {characterCount > 0 && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={cn(
                  "text-[10px] font-medium tabular-nums",
                  isOverLimit 
                    ? "text-red-500" 
                    : isNearLimit 
                      ? "text-amber-500" 
                      : "text-black/30 dark:text-white/30"
                )}
              >
                {characterCount.toLocaleString()} / {MAX_CHARACTERS.toLocaleString()}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
