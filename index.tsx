import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Moon, Sun, Monitor, AlertCircle, ArrowDown, X,
} from 'lucide-react';

import { useChatStore, Message, Feedback } from './src/store/useChatStore';
import { useContextStore } from './src/store/useContextStore';
import { MessageBubble } from './src/components/MessageBubble';
import { ChatInput } from './src/components/ChatInput';
import { LandingPage } from './src/components/LandingPage';
import { Logo } from './src/components/Logo';
import { streamAIResponse } from './src/services/geminiService';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { WELCOME_MESSAGE } from './src/config/prompts';
import { buildStarterPrompts, CONTEXT_WINDOW_SIZE } from './src/config/app';
import { normalizeHistory } from './src/lib/history';
import { useResolvedTheme } from './src/hooks/useResolvedTheme';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function errorMessageFor(err: unknown): string {
  const error = err as Error & { status?: number; retryAfter?: number };
  return error.message || 'Something went wrong. Please try again.';
}

// ─────────────────────────────────────────────────────────────────────────────
// Chat view
// ─────────────────────────────────────────────────────────────────────────────

interface ChatViewProps {
  messages: Message[];
  isLoading: boolean;
  showScroll: boolean;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  onScrollToBottom: () => void;
  onStartChat: (prompt?: string) => void;
  onDelete: (id: string) => void;
  onRetry: (id: string) => void;
  onEdit: (id: string, content: string) => void;
  onRegenerate: (id: string) => void;
  onFeedback: (id: string, feedback: Feedback) => void;
  onQuickReply: (text: string) => void;
  starterPrompts: string[];
}

const ChatView = ({
  messages, isLoading, showScroll, scrollRef, messagesEndRef, onScroll, onScrollToBottom,
  onStartChat, onDelete, onRetry, onEdit, onRegenerate, onFeedback, onQuickReply,
  starterPrompts,
}: ChatViewProps) => (
  <div className="flex-1 relative min-h-0">
    <div
      ref={scrollRef}
      onScroll={onScroll}
      className="absolute inset-0 overflow-y-auto overflow-x-hidden scroll-smooth scrollbar-thin"
    >
      <AnimatePresence mode="wait">
        {messages.length === 0 ? (
          <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="min-h-full flex">
            <LandingPage onStartChat={onStartChat} starterPrompts={starterPrompts} />
          </motion.div>
        ) : (
          <motion.div key="chat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-3xl mx-auto py-6 w-full">
            {messages.map((msg, idx) => (
              <MessageBubble
                key={msg.id}
                msg={msg}
                isLast={idx === messages.length - 1}
                busy={isLoading}
                onDelete={onDelete}
                onRetry={idx === messages.length - 1 ? () => onRetry(msg.id) : undefined}
                onEdit={onEdit}
                onRegenerate={onRegenerate}
                onFeedback={onFeedback}
                onQuickReply={onQuickReply}
              />
            ))}
            <div ref={messagesEndRef} className="h-6" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>

    <AnimatePresence>
      {showScroll && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          onClick={onScrollToBottom}
          className="absolute bottom-4 right-4 w-10 h-10 rounded-full bg-white dark:bg-neutral-900 border border-black/10 dark:border-white/10 shadow-xl flex items-center justify-center text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white transition-colors z-20"
          aria-label="Scroll to latest message"
        >
          <ArrowDown size={18} />
        </motion.button>
      )}
    </AnimatePresence>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// App
// ─────────────────────────────────────────────────────────────────────────────

const App = () => {
  const {
    messages, theme, cycleTheme, addMessage, patchMessage, appendToMessage,
    deleteMessage, truncateFromIndex, setFeedback, clearMessages,
  } = useChatStore();
  const { files, loadKnowledge, consumeFresh } = useContextStore();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quotaCooldown, setQuotaCooldown] = useState(0);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [showScroll, setShowScroll] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isSendingRef = useRef(false);
  // Whether the view should keep following new messages. Set on send, cleared
  // when the user scrolls up, restored when they return to the bottom.
  const stickToBottomRef = useRef(true);

  const isDark = useResolvedTheme();
  const starterPrompts = useMemo(() => buildStarterPrompts(files.map((f) => f.name)), [files]);

  // Apply resolved theme to the document.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }, [isDark]);

  // Start every visit with an empty conversation; only the theme persists.
  useEffect(() => {
    clearMessages();
    void loadKnowledge();
  }, [clearMessages, loadKnowledge]);

  // Auto-dismiss error toasts.
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 6000);
    return () => clearTimeout(timer);
  }, [error]);

  // Quota cooldown countdown.
  useEffect(() => {
    if (quotaCooldown <= 0) return;
    const timer = setTimeout(() => setQuotaCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [quotaCooldown]);

  // Follow new content while the user is anchored to the bottom.
  useEffect(() => {
    if (stickToBottomRef.current) messagesEndRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distance < 160;
    setShowScroll(distance > 240);
  }, []);

  const scrollToBottom = useCallback(() => {
    stickToBottomRef.current = true;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    setShowScroll(false);
  }, []);

  const handleStop = useCallback(() => {
    abortController?.abort();
    setAbortController(null);
    setIsLoading(false);
    isSendingRef.current = false;
  }, [abortController]);

  const requestReply = useCallback(async (userIndex: number) => {
    if (isSendingRef.current) return;
    stickToBottomRef.current = true;

    const all = useChatStore.getState().messages;
    const userMessage = all[userIndex];
    if (!userMessage) return;

    const history = normalizeHistory(all.slice(0, userIndex), CONTEXT_WINDOW_SIZE);
    const fresh = consumeFresh();
    const startedAt = Date.now();

    isSendingRef.current = true;
    setIsLoading(true);
    setError(null);

    const botId = addMessage({ role: 'model', content: '', isStreaming: true });
    const controller = new AbortController();
    setAbortController(controller);

    try {
      const result = await streamAIResponse(userMessage.content, history, {
        signal: controller.signal,
        freshContext: fresh,
        image: userMessage.image,
        onDelta: (text) => appendToMessage(botId, text),
        onReplace: (text) => patchMessage(botId, { content: text }),
        onMeta: ({ citations }) => {
          if (citations.length > 0) patchMessage(botId, { citations });
        },
      });

      patchMessage(botId, {
        isStreaming: false,
        responseTime: Date.now() - startedAt,
        ...(result.citations.length > 0 ? { citations: result.citations } : {}),
      });
    } catch (err) {
      const failure = err as Error & { status?: number; retryAfter?: number };
      const cancelled = failure.message === 'Cancelled.' || failure.name === 'AbortError' || controller.signal.aborted;
      const partial = useChatStore.getState().messages.find((m) => m.id === botId)?.content ?? '';
      const message = errorMessageFor(err);

      if (cancelled) {
        patchMessage(botId, partial.trim()
          ? { isStreaming: false }
          : { isStreaming: false, content: '*Response stopped.*' });
      } else if (failure.status === 429) {
        const wait = failure.retryAfter || 60;
        setQuotaCooldown(wait);
        setError(message);
        patchMessage(botId, {
          isStreaming: false,
          isError: true,
          content: partial.trim() ? `${partial}\n\n> ${message}` : message,
        });
      } else {
        setError(message);
        patchMessage(botId, {
          isStreaming: false,
          isError: true,
          content: partial.trim() ? `${partial}\n\n> ${message}` : message,
        });
      }
    } finally {
      setIsLoading(false);
      setAbortController(null);
      isSendingRef.current = false;
    }
  }, [addMessage, appendToMessage, patchMessage, consumeFresh]);

  const handleSend = useCallback(async (content: string, image?: string) => {
    if (isSendingRef.current || quotaCooldown > 0) return;
    addMessage({ role: 'user', content, ...(image ? { image } : {}) });
    const index = useChatStore.getState().messages.length - 1;
    await requestReply(index);
  }, [addMessage, requestReply, quotaCooldown]);

  const handleStartChat = useCallback((prompt?: string) => {
    if (useChatStore.getState().messages.length === 0) {
      addMessage({ role: 'model', content: WELCOME_MESSAGE });
    }
    if (prompt) void handleSend(prompt);
  }, [addMessage, handleSend]);

  const handleEdit = useCallback(async (id: string, content: string) => {
    if (isSendingRef.current || quotaCooldown > 0) return;
    const index = useChatStore.getState().messages.findIndex((m) => m.id === id);
    if (index < 0) return;
    truncateFromIndex(index);
    addMessage({ role: 'user', content });
    await requestReply(useChatStore.getState().messages.length - 1);
  }, [addMessage, requestReply, truncateFromIndex, quotaCooldown]);

  const handleRegenerate = useCallback(async (id: string) => {
    if (isSendingRef.current || quotaCooldown > 0) return;
    const list = useChatStore.getState().messages;
    let assistantIndex = list.findIndex((m) => m.id === id);
    if (assistantIndex < 0) assistantIndex = list.length - 1;

    let userIndex = -1;
    for (let i = assistantIndex; i >= 0; i -= 1) {
      if (list[i].role === 'user') { userIndex = i; break; }
    }
    if (userIndex < 0) return;

    truncateFromIndex(userIndex + 1);
    await requestReply(userIndex);
  }, [requestReply, truncateFromIndex, quotaCooldown]);

  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;

  return (
    <div className="flex h-dvh bg-white dark:bg-black text-black dark:text-white overflow-hidden font-sans">
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Header */}
        <header className="h-16 lg:h-[72px] flex items-center justify-between px-4 lg:px-8 border-b border-black/5 dark:border-white/5 glass sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <Logo className="w-8 h-8" />
            <div className="flex flex-col min-w-0">
              <h1 className="text-sm font-black uppercase tracking-tight leading-none">SCOUT AI</h1>
              <span className="text-[9px] font-bold text-black/40 dark:text-white/40 uppercase tracking-widest mt-1 truncate">
                Sam&apos;s AI assistant
              </span>
            </div>
            <span className="hidden sm:flex items-center gap-1.5 ml-2 px-2 py-1 rounded-full bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/5">
              <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-br from-green-400 to-emerald-500" />
              <span className="text-[9px] font-bold uppercase tracking-widest text-black/40 dark:text-white/40">Online</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={cycleTheme}
              className="p-2.5 rounded-xl text-black/40 dark:text-white/40 hover:bg-black/5 dark:hover:bg-white/10 hover:text-black dark:hover:text-white transition-all"
              title={`Theme: ${theme}`}
              aria-label={`Theme: ${theme}. Click to change.`}
            >
              <ThemeIcon size={19} />
            </button>
          </div>
        </header>

        {/* Chat + composer */}
        <div className="flex-1 flex flex-col min-h-0 relative">
          <ChatView
            messages={messages}
            isLoading={isLoading}
            showScroll={showScroll}
            scrollRef={scrollRef}
            messagesEndRef={messagesEndRef}
            onScroll={handleScroll}
            onScrollToBottom={scrollToBottom}
            onStartChat={handleStartChat}
            onDelete={deleteMessage}
            onRetry={handleRegenerate}
            onEdit={handleEdit}
            onRegenerate={handleRegenerate}
            onFeedback={setFeedback}
            onQuickReply={handleSend}
            starterPrompts={starterPrompts}
          />

          <div className="w-full border-t border-black/5 dark:border-white/5 bg-white dark:bg-black z-20">
            <div className="max-w-3xl mx-auto">
              <ChatInput
                onSend={handleSend}
                onStop={handleStop}
                isLoading={isLoading}
                quotaCooldown={quotaCooldown}
              />
            </div>
          </div>
        </div>

        {/* Error toast */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.95 }}
              transition={{ type: 'spring', damping: 22, stiffness: 300 }}
              className="fixed bottom-28 left-1/2 -translate-x-1/2 bg-neutral-900 dark:bg-white text-white dark:text-black px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 z-50 max-w-md"
              role="alert"
              aria-live="polite"
            >
              <AlertCircle size={18} className="shrink-0" />
              <span className="font-medium text-sm leading-relaxed">{error}</span>
              <button
                onClick={() => setError(null)}
                className="p-1.5 hover:bg-white/20 dark:hover:bg-black/10 rounded-lg transition-colors shrink-0"
                aria-label="Dismiss error"
              >
                <X size={15} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Mount
// ─────────────────────────────────────────────────────────────────────────────

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
