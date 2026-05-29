import type { VercelRequest, VercelResponse } from '@vercel/node';
import { setCorsHeaders, setSecurityHeaders } from './lib/cors';
import { checkRateLimit } from './lib/rate-limit';
import { validateChatRequest } from './lib/validate';
import { fetchGitHubContext, clearContextCache } from './lib/fetchContext';
import { buildSystemPrompt } from './lib/persona';
import { callGeminiWithFallback, buildGeminiContents } from './lib/gemini';
import { sanitizeOutput, containsSystemPrompt, friendlyErrorMessage } from './lib/errors';
import { logReq, logOk, logErr, logWarn } from './lib/logger';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const origin = req.headers.origin;
  const vercelUrl = process.env.VERCEL_URL;

  // ── Security headers + CORS ──
  const corsAllowed = setCorsHeaders(origin, (k, v) => res.setHeader(k, v), vercelUrl);
  setSecurityHeaders((k, v) => res.setHeader(k, v));

  if (origin && !corsAllowed) {
    logErr('cors', `Rejected origin: "${origin}"`);
    return res.status(403).json({ error: 'Origin not allowed.' });
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  // ── Body size check ──
  const rawBody = typeof req.body === 'object' ? JSON.stringify(req.body) : (req.body as string || '');
  if (rawBody.length > 50_000) {
    return res.status(413).json({ error: 'Request too large.' });
  }

  // ── Rate limit ──
  const ip = (req.headers['x-forwarded-for'] as string || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many requests. Slow down.' });
  }

  // ── Response guard (9s timeout for Vercel Hobby 10s limit) ──
  let responded = false;
  const safetyTimer = setTimeout(() => {
    if (!responded) {
      responded = true;
      res.status(504).json({ error: 'Service timed out. Try again.' });
    }
  }, 9_000);

  try {
    // ── Validate ──
    const validated = validateChatRequest(req.body);
    if ('status' in validated) {
      responded = true;
      return res.status(validated.status).json({ error: validated.error });
    }

    const { message, history, freshContext } = validated;
    logReq('chat', { historyLen: history.length });

    // ── API key check ──
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      logErr('config', 'GEMINI_API_KEY is not set');
      responded = true;
      return res.status(500).json({ error: 'Server configuration error.' });
    }

    // ── Fresh context flag ──
    if (freshContext) clearContextCache();

    // ── Fetch context from GitHub ──
    const context = await fetchGitHubContext({
      username: process.env.GITHUB_USERNAME,
      repo: process.env.GITHUB_REPO,
      folder: process.env.CONTEXT_FOLDER,
    });
    logOk('context', { chars: context.length });

    // ── Build system prompt ──
    const systemPrompt = buildSystemPrompt(context);

    // ── Build Gemini contents ──
    const contents = buildGeminiContents(history, message, 20);

    // ── Call Gemini with fallback chain ──
    const responseText = await callGeminiWithFallback(apiKey, systemPrompt, contents, undefined, undefined, undefined);
    logOk('gemini', { rawLength: responseText.length });

    // ── Sanitize output ──
    const sanitized = sanitizeOutput(responseText);
    logOk('sanitize', { sanitizedLength: sanitized.length });

    if (!sanitized || containsSystemPrompt(sanitized)) {
      logWarn('output', { reason: 'Empty or leaked response' });
      responded = true;
      return res.status(200).json({
        response: "I'm here to help with Sam's projects. Let me know what you'd like to know about them.",
      });
    }

    responded = true;
    return res.status(200).json({ response: sanitized });

  } catch (err) {
    logErr('handler', err);
    responded = true;
    const userMsg = friendlyErrorMessage(err);
    return res.status(500).json({ error: userMsg });
  } finally {
    clearTimeout(safetyTimer);
  }
}
