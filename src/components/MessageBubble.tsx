import { useState, memo, lazy, Suspense, ComponentProps, ComponentType } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  User, Copy, Check, Trash2, RefreshCw, AlertCircle, Zap, Sparkles,
  Pencil, ThumbsUp, ThumbsDown, BookOpen, X, CornerDownLeft,
} from 'lucide-react';
import { Message, Feedback } from '../store/useChatStore';
import { cn } from '../utils';
import { QUICK_REPLIES } from '../config/app';
import { useResolvedTheme } from '../hooks/useResolvedTheme';
import { format } from 'date-fns';

const CodeBlock = lazy(() => import('./CodeBlock').then((m) => ({ default: m.CodeBlock })));

const autoLinkUrls = (text: string): string => {
  const placeholders: string[] = [];
  const protectedText = text.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_match, linkText, url) => {
      placeholders.push(`[${linkText}](${url})`);
      return `\x00LINK${placeholders.length - 1}\x00`;
    },
  );
  const linkedText = protectedText.replace(/(https?:\/\/[^\s<>]+)/g, '[$1]($1)');
  return linkedText.replace(/\x00LINK(\d+)\x00/g, (_match, index) => placeholders[parseInt(index, 10)]);
};

interface MessageBubbleProps {
  msg: Message;
  isLast?: boolean;
  busy?: boolean;
  onRetry?: () => void;
  onDelete?: (id: string) => void;
  onEdit?: (id: string, content: string) => void;
  onRegenerate?: (id: string) => void;
  onFeedback?: (id: string, feedback: Feedback) => void;
  onQuickReply?: (text: string) => void;
  quickReplies?: string[];
}

type CodeProps = ComponentProps<'code'> & { node?: unknown };

export const MessageBubble = memo(({
  msg, isLast, busy, onRetry, onDelete, onEdit, onRegenerate, onFeedback, onQuickReply, quickReplies,
}: MessageBubbleProps) => {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(msg.content);
  const isDark = useResolvedTheme();
  const isUser = msg.role === 'user';
  const isStreaming = msg.isStreaming === true;

  const handleCopy = () => {
    navigator.clipboard.writeText(msg.content).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveEdit = () => {
    const next = draft.trim();
    setEditing(false);
    if (next && next !== msg.content) onEdit?.(msg.id, next);
  };

  const showQuickReplies = !isUser && isLast && !isStreaming && !msg.isError && msg.content && onQuickReply;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
      className={cn(
        'flex flex-col py-5 px-4 md:px-8 group transition-all relative',
        isUser ? 'items-end' : 'items-start',
      )}
    >
      <div className={cn('max-w-[90%] md:max-w-[80%] flex flex-col gap-2.5', isUser ? 'items-end' : 'items-start')}>
        <div className={cn('flex items-center gap-2.5', isUser ? 'flex-row-reverse' : 'flex-row')}>
          <div className={cn(
            'w-7 h-7 rounded-lg flex items-center justify-center border shrink-0',
            isUser
              ? 'bg-black dark:bg-white text-white dark:text-black border-transparent'
              : 'bg-white dark:bg-neutral-900 text-black dark:text-white border-black/10 dark:border-white/10',
          )}>
            {isUser ? <User size={13} /> : <Sparkles size={13} className={cn(msg.isError && 'text-red-500')} />}
          </div>
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-black/40 dark:text-white/40">
            {isUser ? 'You' : 'SCOUT'}
          </span>
          {!isUser && msg.citations && msg.citations.length > 0 && (
            <span
              className="hidden sm:flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400"
              title={`Grounded in ${msg.citations.length} knowledge note(s)`}
            >
              <BookOpen size={10} />
              {msg.citations.length} note{msg.citations.length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className={cn(
          'relative rounded-2xl border transition-all shadow-sm',
          isUser
            ? 'bg-black/[0.04] dark:bg-white/[0.06] border-black/5 dark:border-white/5 rounded-tr-sm px-4 py-3'
            : 'bg-white dark:bg-neutral-900 border-black/10 dark:border-white/10 rounded-tl-sm px-5 py-4 shadow-black/5 dark:shadow-none',
          msg.isError && '!border-red-500/30 !bg-red-500/[0.04]',
        )}>
          {isUser && msg.image && (
            <img
              src={msg.image}
              alt="Attached"
              className="mb-3 max-h-64 rounded-xl border border-black/10 dark:border-white/10 object-contain"
            />
          )}

          {editing ? (
            <div className="w-full min-w-[16rem]">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                autoFocus
                rows={Math.min(8, Math.max(2, draft.split('\n').length))}
                className="w-full resize-none bg-transparent text-sm leading-relaxed text-black dark:text-white focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2 mt-2">
                <button
                  onClick={() => { setEditing(false); setDraft(msg.content); }}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg text-black/50 dark:text-white/50 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X size={12} /> Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg bg-black dark:bg-white text-white dark:text-black"
                >
                  <CornerDownLeft size={12} /> Save & send
                </button>
              </div>
            </div>
          ) : isUser ? (
            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words text-black dark:text-white">
              {msg.content}
            </p>
          ) : (
            <div className={cn('prose-custom !prose-p:text-sm !prose-p:leading-relaxed', msg.isError && '!prose-p:text-red-600 dark:!prose-p:text-red-400')}>
              {msg.isError && (
                <div className="flex items-center gap-1.5 mb-2 not-prose text-[10px] font-black uppercase tracking-widest text-red-500">
                  <AlertCircle size={13} />
                  Something went wrong
                </div>
              )}
              {msg.content ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a({ node: _node, href, children, ...props }) {
                      const isExternal = href?.startsWith('http');
                      return (
                        <a
                          href={href}
                          target={isExternal ? '_blank' : undefined}
                          rel={isExternal ? 'noopener noreferrer' : undefined}
                          className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                          {...props}
                        >
                          {children}
                        </a>
                      );
                    },
                    pre({ children }) {
                      return <>{children}</>;
                    },
                    code({ node: _node, className, children, ...props }: CodeProps) {
                      const match = /language-(\w+)/.exec(className || '');
                      const raw = String(children).replace(/\n$/, '');
                      const isBlock = Boolean(match) || raw.includes('\n');
                      return isBlock ? (
                        <Suspense fallback={<div className="my-4 p-4 rounded-xl border border-black/10 dark:border-white/10 text-sm text-black/40 dark:text-white/40">Loading code…</div>}>
                          <CodeBlock language={match?.[1] || 'text'} value={raw} dark={isDark} />
                        </Suspense>
                      ) : (
                        <code className={className} {...props}>{children}</code>
                      );
                    },
                  }}
                >
                  {autoLinkUrls(msg.content)}
                </ReactMarkdown>
              ) : null}
              {isStreaming && (
                <span className="inline-flex items-center gap-1 ml-1 align-middle" aria-hidden="true">
                  {msg.content
                    ? <span className="inline-block w-[2px] h-4 bg-black/60 dark:bg-white/60 animate-pulse" />
                    : [0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.12 }}
                          className="w-1.5 h-1.5 rounded-full bg-black/40 dark:bg-white/50"
                        />
                      ))}
                </span>
              )}
            </div>
          )}
        </div>

        {showQuickReplies && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="flex flex-wrap gap-2 mt-1"
          >
            <span className="text-[9px] font-black opacity-30 uppercase tracking-widest py-1">Try</span>
            {(quickReplies || QUICK_REPLIES).map((reply) => (
              <button
                key={reply}
                onClick={() => onQuickReply?.(reply)}
                disabled={busy}
                className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-full border border-black/10 dark:border-white/10 text-black/60 dark:text-white/60 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black disabled:opacity-40 transition-all"
              >
                {reply}
              </button>
            ))}
          </motion.div>
        )}

        <div className={cn(
          'flex items-center gap-3 transition-all duration-300 opacity-100 md:opacity-0 md:group-hover:opacity-100',
          isUser ? 'flex-row-reverse' : 'flex-row',
        )}>
          <span className="text-[9px] font-black opacity-25 uppercase tracking-widest">
            {format(msg.timestamp, 'HH:mm')}
          </span>
          {msg.responseTime && !isStreaming && (
            <span className="flex items-center gap-1 text-[9px] font-black opacity-25 uppercase tracking-widest">
              <Zap size={10} />
              {(msg.responseTime / 1000).toFixed(1)}s
            </span>
          )}
          <div className="flex items-center gap-0.5">
            <ActionButton icon={copied ? Check : Copy} onClick={handleCopy} label="Copy" active={copied} />
            {!isUser && onFeedback && !isStreaming && !msg.isError && (
              <>
                <ActionButton
                  icon={ThumbsUp}
                  onClick={() => onFeedback(msg.id, 'up')}
                  label="Helpful"
                  active={msg.feedback === 'up'}
                />
                <ActionButton
                  icon={ThumbsDown}
                  onClick={() => onFeedback(msg.id, 'down')}
                  label="Not helpful"
                  active={msg.feedback === 'down'}
                />
              </>
            )}
            {!isUser && onRegenerate && !isStreaming && (
              <ActionButton icon={RefreshCw} onClick={() => onRegenerate(msg.id)} label="Regenerate" disabled={busy} danger={msg.isError} />
            )}
            {isUser && onEdit && (
              <ActionButton icon={Pencil} onClick={() => { setDraft(msg.content); setEditing(true); }} label="Edit" disabled={busy} />
            )}
            {isLast && !isUser && onRetry && msg.isError && (
              <ActionButton icon={RefreshCw} onClick={onRetry} label="Retry" danger />
            )}
            {onDelete && (
              <ActionButton icon={Trash2} onClick={() => onDelete(msg.id)} label="Delete" danger disabled={busy} />
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
});

MessageBubble.displayName = 'MessageBubble';

interface ActionButtonProps {
  icon: ComponentType<{ size: number }>;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  label: string;
}

const ActionButton = ({ icon: Icon, onClick, active, danger, disabled, label }: ActionButtonProps) => (
  <div className="relative group/btn">
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'p-1.5 rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed',
        active
          ? 'text-black dark:text-white bg-black/10 dark:bg-white/10'
          : danger
            ? 'text-black/25 dark:text-white/25 hover:text-red-500 hover:bg-red-500/10'
            : 'text-black/25 dark:text-white/25 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10',
      )}
      aria-label={label}
      title={label}
    >
      <Icon size={13} />
    </button>
    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-black dark:bg-white text-white dark:text-black text-[8px] font-black uppercase tracking-widest rounded opacity-0 group-hover/btn:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 shadow-xl">
      {label}
    </div>
  </div>
);
