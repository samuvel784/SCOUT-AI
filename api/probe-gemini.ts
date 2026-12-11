import type { VercelRequest, VercelResponse } from '@vercel/node';
import { streamGeminiWithFallback } from './_lib/gemini';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({ probe: 'gemini', ok: typeof streamGeminiWithFallback === 'function', node: process.version });
}
