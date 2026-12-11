import { useState, useRef, useCallback, useEffect } from 'react';
import TextareaAutosize from 'react-textarea-autosize';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Square, ImagePlus, Mic, MicOff, X, Loader2 } from 'lucide-react';
import { cn } from '../utils';
import { ALLOWED_IMAGE_TYPES, MAX_CHARACTERS, MAX_IMAGE_BYTES } from '../config/app';

interface ChatInputProps {
  onSend: (content: string, image?: string) => void;
  onStop: () => void;
  isLoading: boolean;
  quotaCooldown: number;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read image.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode image.'));
    image.src = src;
  });
}

/** Downscales large images so they don't blow the request/localStorage budget. */
async function prepareImage(file: File): Promise<string> {
  const dataUrl = await fileToDataUrl(file);
  if (file.size <= 700 * 1024) return dataUrl;

  try {
    const image = await loadImage(dataUrl);
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    if (scale >= 1) return dataUrl;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return dataUrl;

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return dataUrl;
  }
}

export const ChatInput = ({ onSend, onStop, isLoading, quotaCooldown }: ChatInputProps) => {
  const [input, setInput] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const characterCount = input.length;
  const isOverLimit = characterCount > MAX_CHARACTERS;
  const isNearLimit = characterCount > MAX_CHARACTERS * 0.9;
  const canSend = (input.trim().length > 0 || !!image) && !isLoading && !isOverLimit && quotaCooldown === 0;

  const handleSend = useCallback(() => {
    if (!canSend) return;
    const text = input.trim() || 'What can you tell me about this image?';
    onSend(text, image || undefined);
    setInput('');
    setImage(null);
    setImageError(null);
    textareaRef.current?.focus();
  }, [canSend, input, image, onSend]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const handleFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setImageError('Use a PNG, JPEG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('Image is too large (max 4MB).');
      return;
    }
    try {
      setImage(await prepareImage(file));
    } catch {
      setImageError('Could not read that image.');
    }
  }, []);

  const toggleVoice = useCallback(() => {
    const Speech = (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition;
    if (!Speech) {
      setImageError('Voice input is not supported in this browser.');
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new Speech();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      setInput((prev) => (prev ? `${prev} ${transcript}`.trim() : transcript.trim()));
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, [listening]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const placeholder = quotaCooldown > 0
    ? `Please wait ${quotaCooldown}s before asking again…`
    : 'Ask about Sam, his projects, or how to reach him…';

  return (
    <div className="p-4 lg:p-6 bg-white dark:bg-black border-t border-black/5 dark:border-white/5 overflow-x-clip">
      <div className="max-w-4xl mx-auto space-y-2.5">
        <div className="relative group">
          <div className="absolute -inset-1 bg-black/5 dark:bg-white/5 rounded-[2rem] opacity-0 group-focus-within:opacity-100 blur-xl transition-all duration-500" />

          <div className="relative flex flex-col gap-2 bg-white dark:bg-neutral-950 border-2 border-black/25 dark:border-white/35 focus-within:border-black/70 dark:focus-within:border-white/70 focus-within:ring-2 focus-within:ring-black/10 dark:focus-within:ring-white/15 p-2.5 transition-all duration-300 shadow-lg shadow-black/5 dark:shadow-none rounded-[1.75rem]">
            <AnimatePresence>
              {image && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="px-2 pt-1"
                >
                  <div className="relative inline-block">
                    <img src={image} alt="Attachment preview" className="h-20 rounded-xl border border-black/10 dark:border-white/10 object-contain" />
                    <button
                      onClick={() => setImage(null)}
                      className="absolute -top-2 -right-2 p-1 rounded-full bg-black text-white dark:bg-white dark:text-black shadow"
                      aria-label="Remove image"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-end gap-2">
              <input
                ref={fileRef}
                type="file"
                accept={ALLOWED_IMAGE_TYPES.join(',')}
                className="hidden"
                onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }}
              />
              <button
                onClick={() => fileRef.current?.click()}
                disabled={isLoading || quotaCooldown > 0}
                className="p-2.5 mb-0.5 rounded-full text-black/40 dark:text-white/40 hover:bg-black/5 dark:hover:bg-white/10 hover:text-black dark:hover:text-white disabled:opacity-30 transition-all"
                title="Attach image"
                aria-label="Attach image"
              >
                <ImagePlus size={18} />
              </button>

              <TextareaAutosize
                ref={textareaRef}
                minRows={1}
                maxRows={8}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={cn(
                  'flex-1 bg-transparent px-1 py-2.5 focus:outline-none font-medium resize-none scrollbar-hide text-[15px] leading-relaxed',
                  isOverLimit
                    ? 'placeholder:text-red-400/50 text-red-500'
                    : 'placeholder:text-black/25 dark:placeholder:text-white/25 text-black dark:text-white',
                )}
                disabled={quotaCooldown > 0}
                aria-label="Message input"
              />

              <div className="flex items-center gap-1.5 pb-0.5">
                <button
                  onClick={toggleVoice}
                  disabled={isLoading || quotaCooldown > 0}
                  className={cn(
                    'p-2.5 rounded-full transition-all disabled:opacity-30',
                    listening
                      ? 'bg-red-500/10 text-red-500'
                      : 'text-black/40 dark:text-white/40 hover:bg-black/5 dark:hover:bg-white/10 hover:text-black dark:hover:text-white',
                  )}
                  title={listening ? 'Stop voice input' : 'Voice input'}
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                >
                  {listening ? <MicOff size={18} /> : <Mic size={18} />}
                </button>

                {isLoading ? (
                  <motion.button
                    onClick={onStop}
                    whileTap={{ scale: 0.95 }}
                    className="p-3 rounded-full text-white dark:text-black bg-gradient-to-br from-black to-gray-800 dark:from-white dark:to-gray-200 shadow-md"
                    title="Stop generating"
                    aria-label="Stop generating"
                  >
                    <Square size={17} fill="currentColor" />
                  </motion.button>
                ) : (
                  <motion.button
                    onClick={handleSend}
                    disabled={!canSend}
                    whileTap={canSend ? { scale: 0.95 } : {}}
                    className={cn(
                      'p-3 rounded-full transition-all shadow-md',
                      !canSend
                        ? 'text-black/20 dark:text-white/20 bg-black/5 dark:bg-white/5 cursor-not-allowed'
                        : 'text-white dark:text-black bg-gradient-to-br from-black to-gray-800 dark:from-white dark:to-gray-200 hover:shadow-lg',
                    )}
                    title="Send message"
                    aria-label="Send message"
                  >
                    {quotaCooldown > 0 ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
                  </motion.button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-3 min-h-[18px]">
          <span className="hidden sm:block text-[10px] text-black/30 dark:text-white/30 font-medium">
            {imageError
              ? <span className="text-red-500">{imageError}</span>
              : 'Enter to send · Shift+Enter for a new line'}
          </span>
          <div className="flex items-center gap-3 ml-auto">
            {quotaCooldown > 0 && (
              <span className="text-[10px] font-semibold text-amber-500 tabular-nums">
                Cooling down · {quotaCooldown}s
              </span>
            )}
            <AnimatePresence>
              {characterCount > 0 && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className={cn(
                    'text-[10px] font-medium tabular-nums',
                    isOverLimit ? 'text-red-500' : isNearLimit ? 'text-amber-500' : 'text-black/30 dark:text-white/30',
                  )}
                >
                  {characterCount.toLocaleString()} / {MAX_CHARACTERS.toLocaleString()}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};
