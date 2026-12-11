import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleChat } from './_lib/chat-core';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({ probe: 'chat-core', ok: typeof handleChat === 'function', node: process.version });
}
