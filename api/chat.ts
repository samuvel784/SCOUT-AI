import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchGitHubContext, clearContextCache } from '../lib/fetchContext';
import { callGeminiAPI, friendlyError, sanitizeOutput } from '../lib/secure-api';
import { buildSystemPrompt, PERSONA_FINGERPRINTS } from '../lib/persona';

// ─────────────────────────────────────────────────────────────────────────────
// Rate Limiter — simple in-memory token bucket per IP
// ─────────────────────────────────────────────────────────────────────────────

interface Bucket {
  tokens: number;
  lastRefill: number;
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateLimitMap = new Map<string, Bucket>();

function getRateLimitBucket(ip: string): Bucket {
  const now = Date.now();
  const bucket = rateLimitMap.get(ip);
  if (!bucket || now - bucket.lastRefill >= RATE_LIMIT_WINDOW_MS) {
    return { tokens: RATE_LIMIT_MAX_REQUESTS, lastRefill: now };
  }
  return bucket;
}

function checkRateLimit(ip: string): boolean {
  const bucket = getRateLimitBucket(ip);
  const now = Date.now();
  const elapsed = now - bucket.lastRefill;
  const refill = Math.floor(elapsed / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_MAX_REQUESTS;
  bucket.tokens = Math.min(RATE_LIMIT_MAX_REQUESTS, bucket.tokens + refill);
  bucket.lastRefill = now;

  if (bucket.tokens <= 0) return false;
  bucket.tokens--;
  rateLimitMap.set(ip, bucket);

  if (rateLimitMap.size > 100) {
    const cutoff = now - RATE_LIMIT_WINDOW_MS * 2;
    for (const [key, b] of rateLimitMap) {
      if (b.lastRefill < cutoff) rateLimitMap.delete(key);
    }
  }

  return true;
}

interface Message {
  role: 'user' | 'model';
  content: string;
}

interface RequestBody {
  message: string;
  history?: Message[];
  freshContext?: boolean;
}

const MAX_BODY_SIZE = 50_000;

// ─────────────────────────────────────────────────────────────────────────────
// CORS allowed origins
// ─────────────────────────────────────────────────────────────────────────────
const ALLOWED_ORIGINS: (string | RegExp)[] = [
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://scout-ai.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
  /^https?:\/\/localhost(:\d+)?$/,
];

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  return ALLOWED_ORIGINS.some(allowed =>
    typeof allowed === 'string' ? allowed === origin : allowed.test(origin)
  );
}

function containsSystemPrompt(text: string): boolean {
  const normalized = text.toLowerCase();
  return PERSONA_FINGERPRINTS.some(fp => normalized.includes(fp.toLowerCase()));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // ── Security headers (set before any return) ──
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-XSS-Protection', '0');

  // ── CORS check ──
  if (origin && !isOriginAllowed(origin)) {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  // ── Body size limit ──
  const rawBody = typeof req.body === 'object' ? JSON.stringify(req.body) : (req.body as string || '');
  if (rawBody.length > MAX_BODY_SIZE) {
    return res.status(413).json({ error: 'Request too large.' });
  }

  // ── Rate limiting ──
  const ip = (req.headers['x-forwarded-for'] as string || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many requests. Slow down.' });
  }

  try {
    const { message, history = [], freshContext }: RequestBody = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    if (message.length > 10000) {
      return res.status(400).json({ error: 'Message is too long. Keep it under 10,000 characters.' });
    }

    if (!Array.isArray(history) || !history.every(h => h.role === 'user' || h.role === 'model')) {
      return res.status(400).json({ error: 'Invalid history format.' });
    }

    if (freshContext) clearContextCache();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error('GEMINI_API_KEY is not set in environment variables');
      return res.status(500).json({ error: 'Server configuration error.' });
    }

    // Fetch latest context from GitHub repo — always fresh, never cached on server
    const context = await fetchGitHubContext({
      username: process.env.GITHUB_USERNAME,
      repo: process.env.GITHUB_REPO,
      folder: process.env.CONTEXT_FOLDER,
    });

    const systemPrompt = buildSystemPrompt(context);

    const contents = history.slice(-20).map((h) => ({
      role: h.role,
      parts: [{ text: h.content }],
    }));

    contents.push({
      role: 'user',
      parts: [{ text: message }],
    });

    const responseText = await callGeminiAPI(apiKey, systemPrompt, contents);

    // ── Output sanitization: strip any system prompt leakage ──
    const sanitized = sanitizeOutput(responseText);
    if (containsSystemPrompt(sanitized)) {
      return res.status(200).json({ response: "I'm here to help with Sam's projects. Let me know what you'd like to know about them." });
    }

    return res.status(200).json({ response: sanitized });

  } catch (error: unknown) {
    const err = error as Error;
    console.error('Chat API Error:', err);
    return res.status(500).json({ error: friendlyError(err?.message || '') });
  }
}
