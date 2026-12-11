import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleKnowledge } from './_lib/knowledge-core';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({ probe: 'knowledge-core', ok: typeof handleKnowledge === 'function', node: process.version });
}
