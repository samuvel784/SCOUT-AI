import { useState, memo, ComponentProps, ComponentType } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { 
  User, Copy, Check, Trash2, 
  RefreshCw, AlertCircle, Zap, Sparkles
} from 'lucide-react';
import { Message } from '../store/useChatStore';
import { cn } from '../utils';
import { format } from 'date-fns';

const EMPTY_PLUGINS: never[] = [];

const autoLinkUrls = (text: string): string => {
  const placeholders: string[] = [];
  const protectedText = text.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_match, linkText, url) => {
      placeholders.push(`[${linkText}](${url})`);
      return `\x00LINK${placeholders.length - 1}\x00`;
    }
  );
  const linkedText = protectedText.replace(
    /(https?:\/\/[^\s<>]+)/g,
    '[$1]($1)'
  );
  return linkedText.replace(/\x00LINK(\d+)\x00/g, (_match, index) => placeholders[parseInt(index)]);
};

interface MessageBubbleProps {
  msg: Message;
  onRetry?: () => void;
  onDelete?: () => void;
  onQuickReply?: (text: string) => void;
  quickReplies?: string[];
  isLast?: boolean;
}

const DEFAULT_QUICK_REPLIES = [
  "Tell me more",
  "Show all projects",
  "Visit Portfolio",
  "What can you help with?"
];

const CodeBlock = memo(({ language, value }: { language: string; value: string }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group my-6 rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 shadow-sm">
      <div className="flex items-center justify-between px-5 py-3 bg-black/5 dark:bg-white/5 border-b border-black/10 dark:border-white/10">
        <span className="text-[10px] font-mono font-black text-black/40 dark:text-white/40 uppercase tracking-[0.2em]">
          {language || 'code'}
        </span>
        <button
          onClick={handleCopy}
          className="p-2 text-black/40 dark:text-white/40 hover:text-black dark:hover:text-white transition-all"
          aria-label="Copy code"
        >
          {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
        </button>
      </div>
      <SyntaxHighlighter
        language={language || 'text'}
        style={vscDarkPlus}
        showLineNumbers={true}
        customStyle={{
          margin: 0,
          padding: '1.5rem',
          fontSize: '0.85rem',
          backgroundColor: 'transparent',
        }}
      >
        {value}
      </SyntaxHighlighter>
    </div>
  );
});

CodeBlock.displayName = 'CodeBlock';

type CodeProps = ComponentProps<'code'> & {
  inline?: boolean;
  className?: string;
};

export const MessageBubble = memo(({ msg, onRetry, onDelete, onQuickReply, quickReplies, isLast }: MessageBubbleProps) => {
  const [copied, setCopied] = useState(false);
  const isUser = msg.role === 'user';

  const handleCopy = () => {
    navigator.clipboard.writeText(msg.content).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
      className={cn(
        "flex flex-col py-6 px-4 md:px-8 group transition-all duration-500 relative overflow-hidden",
        isUser ? "items-end" : "items-start"
      )}
    >
      <div className={cn(
        "max-w-[85%] md:max-w-[75%] flex flex-col gap-3",
        isUser ? "items-end" : "items-start"
      )}>
        <div className={cn(
          "flex items-center gap-3",
          isUser ? "flex-row-reverse" : "flex-row"
        )}>
          <div className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center shadow-lg transition-all duration-500 border shrink-0",
            isUser 
              ? 'bg-black dark:bg-white text-white dark:text-black border-transparent' 
              : 'bg-white dark:bg-black text-black dark:text-white border-black/10 dark:border-white/10'
          )}>
            {isUser ? (
              <User size={14} />
            ) : (
              <Sparkles size={14} className={cn(msg.isError && "text-red-500")} />
            )}
          </div>
          <div className={cn(
            "flex flex-col",
            isUser ? "items-end" : "items-start"
          )}>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-black/40 dark:text-white/40">
              {isUser ? 'You' : 'SCOUT AI'}
            </span>
          </div>
        </div>

        <div className={cn(
          "relative p-5 rounded-2xl border transition-all duration-500 shadow-sm",
          isUser 
            ? 'bg-black/5 dark:bg-white/5 border-black/5 dark:border-white/5 rounded-tr-none' 
            : 'bg-white dark:bg-neutral-900 border-black/10 dark:border-white/10 rounded-tl-none shadow-xl shadow-black/5 dark:shadow-none'
        )}>
          <div className={cn(
            "prose-custom !prose-p:text-sm !prose-p:leading-relaxed",
            msg.isError && "text-red-500 italic"
          )}>
            {msg.isError && <AlertCircle className="inline-block mr-2" size={16} />}
            {msg.content ? (
              <ReactMarkdown
                remarkPlugins={EMPTY_PLUGINS}
                components={{
                  a({ href, children, ...props }) {
                    const isExternal = href?.startsWith('http');
                    return (
                      <a
                        href={href}
                        target={isExternal ? '_blank' : undefined}
                        rel={isExternal ? 'noopener noreferrer' : undefined}
                        className="text-blue-500 dark:text-blue-400 hover:underline font-medium"
                        {...props}
                      >
                        {children}
                      </a>
                    );
                  },
                  code({ inline, className, children, ...props }: CodeProps) {
                    const match = /language-(\w+)/.exec(className || '');
                    return !inline && match ? (
                      <CodeBlock
                        language={match[1]}
                        value={String(children).replace(/\n$/, '')}
                      />
                    ) : (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  }
                }}
              >
                {autoLinkUrls(msg.content)}
              </ReactMarkdown>
            ) : null}
          </div>
        </div>

        {!isUser && isLast && !msg.isError && msg.content && onQuickReply && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="flex flex-wrap gap-2 mt-4"
          >
            <span className="text-[9px] font-black opacity-30 uppercase tracking-widest py-1">
              Try:
            </span>
            {(quickReplies || DEFAULT_QUICK_REPLIES).map((reply) => (
              <button
                key={reply}
                onClick={() => onQuickReply(reply)}
                className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-full border border-black/10 dark:border-white/10 text-black/60 dark:text-white/60 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-all"
              >
                {reply}
              </button>
            ))}
          </motion.div>
        )}

        <div className={cn(
          "flex items-center gap-4 opacity-0 group-hover:opacity-100 transition-all duration-300",
          isUser ? "flex-row-reverse" : "flex-row"
        )}>
          <span className="text-[9px] font-black opacity-20 uppercase tracking-widest">
            {format(msg.timestamp, 'HH:mm')}
          </span>
          {msg.responseTime && (
            <span className="flex items-center gap-1 text-[9px] font-black opacity-20 uppercase tracking-widest">
              <Zap size={10} />
              {msg.responseTime}ms
            </span>
          )}
          <div className="flex items-center gap-1">
            <button
              onClick={handleCopy}
              className="p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-all text-black/40 dark:text-white/40 hover:text-black dark:hover:text-white"
              title="Copy"
              aria-label="Copy message"
            >
              {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
            </button>
            {!isUser && isLast && onRetry && (
              <ActionButton icon={RefreshCw} onClick={onRetry} active={msg.isError} danger={msg.isError} label="Retry" />
            )}
            {onDelete && (
              <ActionButton icon={Trash2} onClick={onDelete} danger label="Delete" />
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
  label: string;
}

const ActionButton = ({ icon: Icon, onClick, active, danger, label }: ActionButtonProps) => (
  <div className="relative group/btn">
    <button
      onClick={onClick}
      className={cn(
        "p-2 rounded-lg transition-all",
        active ? "text-black dark:text-white bg-black/5 dark:bg-white/5" : 
        danger ? "text-black/20 dark:text-white/20 hover:text-red-500 hover:bg-red-500/10" :
        "text-black/20 dark:text-white/20 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
      )}
      aria-label={label}
    >
      <Icon size={14} />
    </button>
    {label && (
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-black dark:bg-white text-white dark:text-black text-[8px] font-black uppercase tracking-widest rounded opacity-0 group-hover/btn:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 shadow-xl">
        {label}
      </div>
    )}
  </div>
);
