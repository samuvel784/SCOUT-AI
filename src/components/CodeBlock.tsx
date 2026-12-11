import { useState, memo } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check } from 'lucide-react';

export const CodeBlock = memo(({ language, value, dark = true }: { language: string; value: string; dark?: boolean }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group my-5 rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 shadow-sm">
      <div className="flex items-center justify-between px-5 py-2.5 bg-black/[0.03] dark:bg-white/5 border-b border-black/10 dark:border-white/10">
        <span className="text-[10px] font-mono font-black text-black/40 dark:text-white/40 uppercase tracking-[0.2em]">
          {language || 'code'}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-black/40 dark:text-white/40 hover:text-black dark:hover:text-white transition-all rounded-md hover:bg-black/5 dark:hover:bg-white/10"
          aria-label="Copy code"
        >
          {copied ? <Check size={13} className="text-green-500" /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <SyntaxHighlighter
        language={language || 'text'}
        style={dark ? vscDarkPlus : oneLight}
        showLineNumbers={value.split('\n').length > 1}
        customStyle={{
          margin: 0,
          padding: '1.25rem 1.5rem',
          fontSize: '0.85rem',
          background: dark ? '#0b0b0f' : '#fafafa',
          borderRadius: 0,
        }}
        lineNumberStyle={{ opacity: 0.35 }}
      >
        {value}
      </SyntaxHighlighter>
    </div>
  );
});

CodeBlock.displayName = 'CodeBlock';
