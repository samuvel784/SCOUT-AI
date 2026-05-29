import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, AnimatePresence } from 'framer-motion';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { Moon, Sun, AlertCircle, Trash2, Download, RefreshCw, FileText, X } from 'lucide-react';
import { useChatStore, Message } from './src/store/useChatStore';
import { useContextStore } from './src/store/useContextStore';
import { MessageBubble } from './src/components/MessageBubble';
import { ChatInput } from './src/components/ChatInput';
import { LandingPage } from './src/components/LandingPage';
import { generateAIResponse } from './src/services/geminiService';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { TypingIndicator } from './src/components/TypingIndicator';
import { WELCOME_MESSAGE } from './src/config/prompts';
import { clearContextCache } from './lib/fetchContext';

// ─────────────────────────────────────────────────────────────────────────────
// Error sanitizer — natural language, not bot-speak
// ─────────────────────────────────────────────────────────────────────────────
const sanitizeError = (message: string): string => {
  if (!message) return "Something went wrong. Try again.";

  const map: Record<string, string> = {
    'GEMINI_API_KEY is missing': "API key isn't configured. Check the .env file.",
    '401': "Authentication failed. Check the API key.",
    '403': "Access denied. Check permissions.",
    'quota': "Rate limited by API. The AI is retrying automatically — please wait.",
    'rate_limit': "Rate limited by API. The AI is retrying automatically — please wait.",
    'RESOURCE_EXHAUSTED': "Rate limited by API. The AI is retrying automatically — please wait.",
    '429': "Too many requests right now — wait a moment and try again.",
    '503': "Service is temporarily down. Try again in a few seconds.",
    '502': "Service is having trouble. Try again.",
    '400': "Couldn't process that. Try rephrasing.",
    '404': "Model not found. Check configuration.",
    'Cancelled': "Response stopped.",
  };

  for (const [key, value] of Object.entries(map)) {
    if (message.includes(key)) return value;
  }

  if (message.includes('API key') || message.includes('auth')) return "API key issue. Check configuration.";
  if (message.includes('network') || message.includes('fetch') || message.includes('connection')) return "Connection error. Check your internet.";

  return message || "Something went wrong. Try again.";
};

const CONTEXT_WINDOW_SIZE = 20;
const isUserMessage = (msg: Message): boolean => msg.role === 'user';

// ─────────────────────────────────────────────────────────────────────────────
// Chat View
// ─────────────────────────────────────────────────────────────────────────────
const ChatView = ({
  messages,
  messagesEndRef,
  onStartChat,
  isLoading,
  isUsingTool,
  onDeleteMessage,
  onRetryMessage,
  onQuickReply,
  quickReplies
}: {
  messages: Message[];
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  onStartChat: () => void;
  isLoading: boolean;
  isUsingTool: boolean;
  onDeleteMessage: (id: string) => void;
  onRetryMessage: () => void;
  onQuickReply: (text: string) => void;
  quickReplies?: string[];
}) => (
  <div className="flex-1 flex flex-col relative min-w-0 overflow-y-auto scroll-smooth scrollbar-hide">
    <AnimatePresence mode="wait">
      {messages.length === 0 ? (
        <motion.div
          key="landing"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="h-full scrollbar-hide"
        >
          <LandingPage onStartChat={onStartChat} />
        </motion.div>
      ) : (
        <motion.div
          key="chat"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="max-w-4xl mx-auto py-8 lg:py-12 w-full"
        >
          {messages.map((msg, idx) => (
            <MessageBubble
              key={msg.id}
              msg={msg}
              isLast={idx === messages.length - 1}
              onDelete={() => onDeleteMessage(msg.id)}
              onRetry={!isUserMessage(msg) && idx === messages.length - 1 ? onRetryMessage : undefined}
              onQuickReply={onQuickReply}
              quickReplies={quickReplies}
            />
          ))}
          {isLoading && (
            <div className="px-4 md:px-8">
              <TypingIndicator isUsingTool={isUsingTool} />
            </div>
          )}
          <div ref={messagesEndRef} className="h-4" />
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// App
// ─────────────────────────────────────────────────────────────────────────────
const App = () => {
  const { theme, toggleTheme, messages, addMessage, updateMessage, deleteMessage, clearMessages } = useChatStore();
  const [isLoading, setIsLoading] = useState(false);
  const [isUsingTool, setIsUsingTool] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasStartedChat, setHasStartedChat] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { fileNames, isLoading: contextLoading, loadFileNames, clearFileNames, knowledgeDeleted } = useContextStore();

  useEffect(() => { if (!knowledgeDeleted) loadFileNames(); }, [loadFileNames, knowledgeDeleted]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, []);

  useEffect(() => {
    if (messages.length > 0) scrollToBottom();
  }, [messages.length, scrollToBottom]);

  // Auto-dismiss error after 5 seconds
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(timer);
  }, [error]);

  // Apply theme
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }
  }, [theme]);

  const handleStop = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
      setIsLoading(false);
      setIsUsingTool(false);
    }
  };

  const handleClearChat = () => {
    handleStop();
    clearMessages();
    setHasStartedChat(false);
  };

  const handleStartChat = () => {
    if (!hasStartedChat) {
      addMessage({ role: 'model', content: WELCOME_MESSAGE });
      setHasStartedChat(true);
    }
  };

  const handleExportChat = () => {
    const text = messages.map(m =>
      `### ${m.role === 'user' ? 'You' : 'SCOUT AI'} (${new Date(m.timestamp).toLocaleString()})\n\n${m.content}`
    ).join('\n\n---\n\n');
    const blob = new Blob([text], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scout-chat-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRetry = async () => {
    const lastBotMessage = [...messages].reverse().find(m => m.role === 'model');
    if (lastBotMessage) {
      deleteMessage(lastBotMessage.id);
      const lastUserMessage = [...messages].reverse().find(m => m.role === 'user');
      if (lastUserMessage) await handleSendMessage(lastUserMessage.content, true);
    }
  };

  const handleSendMessage = async (content: string, isRetry = false) => {
    setError(null);
    setIsLoading(true);
    const startTime = Date.now();

    if (!isRetry) {
      addMessage({ role: 'user', content });
    }

    const botMsgId = addMessage({ role: 'model', content: '' });

    let fullResponse = "";
    const controller = new AbortController();
    setAbortController(controller);

    try {
      const currentMessages = useChatStore.getState().messages;
      const history = currentMessages.slice(-CONTEXT_WINDOW_SIZE).map(m => ({
        role: m.role,
        content: m.content,
      }));

      await generateAIResponse(content, history, {
        onChunk: (chunk: string) => {
          if (chunk.startsWith('__TOOL_USE_START__')) { setIsUsingTool(true); return; }
          if (chunk.startsWith('__TOOL_USE_END__')) { setIsUsingTool(false); return; }
          fullResponse += chunk;
          updateMessage(botMsgId, fullResponse);
        },
        signal: controller.signal,
      });

      updateMessage(botMsgId, fullResponse, { responseTime: Date.now() - startTime });

    } catch (err: unknown) {
      const error = err as Error;
      if (error.message === 'Cancelled.' || error.name === 'AbortError') {
        // User stopped — keep whatever was streamed, append a note
        updateMessage(botMsgId, fullResponse
          ? fullResponse + "\n\n*Stopped.*"
          : "*Response stopped.*"
        );
      } else {
        const msg = sanitizeError(error.message);
        setError(msg);
        updateMessage(botMsgId, "Ran into an issue — try again.", { isError: true });
      }
    } finally {
      setIsLoading(false);
      setIsUsingTool(false);
      setAbortController(null);
    }
  };

  return (
    <div className="flex h-screen bg-white dark:bg-black text-black dark:text-white overflow-hidden font-sans">
      <main className="flex-1 flex flex-col relative min-w-0">

        {/* ── Header ── */}
        <header className="h-16 lg:h-20 flex items-center justify-between px-4 lg:px-8 border-b border-black/5 dark:border-white/5 glass sticky top-0 z-20">
          <div className="flex items-center gap-8">
            <div className="flex flex-col">
              <h1 className="text-sm font-black text-black dark:text-white uppercase tracking-tight">SCOUT AI</h1>
              <div className="flex items-center gap-2">
                <motion.span
                  className="w-1.5 h-1.5 rounded-full bg-gradient-to-br from-green-400 to-emerald-500"
                  animate={{ scale: [1, 1.2, 1], opacity: [0.8, 1, 0.8] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                <span className="text-[10px] font-bold text-black/40 dark:text-white/40 uppercase tracking-widest">
                  Personal Assistant
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {fileNames.length > 0 && (
              <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 bg-black/5 dark:bg-white/5 rounded-lg border border-black/10 dark:border-white/10">
                <FileText size={12} className="text-black/40 dark:text-white/40" />
                <span className="text-[9px] font-bold text-black/40 dark:text-white/40 tracking-wider">
                  {fileNames.length} file{fileNames.length > 1 ? 's' : ''}
                </span>
                <button
                  onClick={loadFileNames}
                  disabled={contextLoading}
                  className="ml-1 p-0.5 hover:bg-black/10 dark:hover:bg-white/10 rounded transition-all disabled:opacity-30"
                  title="Refresh knowledge"
                  aria-label="Refresh knowledge files"
                >
                  <RefreshCw size={10} className={contextLoading ? 'animate-spin' : ''} />
                </button>
                <button
                  onClick={() => { clearFileNames(); clearContextCache(); }}
                  className="p-0.5 hover:text-red-500 hover:bg-red-500/10 rounded transition-all"
                  title="Clear knowledge"
                  aria-label="Clear stored knowledge"
                >
                  <X size={10} />
                </button>
              </div>
            )}
            {messages.length > 0 && (
              <>
                <button
                  onClick={handleExportChat}
                  className="p-2.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl transition-all text-black/40 dark:text-white/40 hover:text-black dark:hover:text-white"
                  title="Export Chat"
                  aria-label="Export chat as Markdown"
                >
                  <Download size={18} />
                </button>
                <button
                  onClick={handleClearChat}
                  className="p-2.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl transition-all text-black/40 dark:text-white/40 hover:text-red-500"
                  title="Clear Chat"
                  aria-label="Clear chat"
                >
                  <Trash2 size={18} />
                </button>
              </>
            )}
            <button
              onClick={toggleTheme}
              className="p-2.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl transition-all text-black/40 dark:text-white/40 hover:text-black dark:hover:text-white"
              title="Toggle Theme"
              aria-label="Toggle dark mode"
            >
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </header>

        {/* ── Main Content ── */}
        <div className="flex-1 flex flex-col relative min-w-0 overflow-hidden">
          <Routes>
            <Route path="/" element={
              <ChatView
                messages={messages}
                messagesEndRef={messagesEndRef}
                isLoading={isLoading}
                isUsingTool={isUsingTool}
                onStartChat={handleStartChat}
                onDeleteMessage={deleteMessage}
                onRetryMessage={handleRetry}
                onQuickReply={handleSendMessage}
                quickReplies={fileNames.length > 0 ? ["Tell me more", "Show all projects", "What can you help with?", "Visit Portfolio"] : undefined}
              />
            } />
          </Routes>

          {/* ── Input Bar ── */}
          <div className="w-full border-t border-black/5 dark:border-white/5 bg-white dark:bg-black z-30">
            <div className="max-w-4xl mx-auto">
              <ChatInput
                onSend={handleSendMessage}
                onStop={handleStop}
                isLoading={isLoading}
                isUsingTool={isUsingTool}
              />
            </div>
          </div>
        </div>

        {/* ── Error Toast ── */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 50, scale: 0.9 }}
              transition={{ type: "spring", damping: 20, stiffness: 300 }}
              className="fixed bottom-32 left-1/2 -translate-x-1/2 bg-gradient-to-r from-amber-500 to-orange-500 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 z-50 max-w-md"
              role="alert"
              aria-live="polite"
            >
              <AlertCircle size={20} />
              <span className="font-medium text-sm leading-relaxed">{error}</span>
              <button
                onClick={() => setError(null)}
                className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                aria-label="Dismiss error"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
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
        <HashRouter>
          <App />
        </HashRouter>
      </ErrorBoundary>
    </React.StrictMode>
  );
}
