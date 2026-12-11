import type { VercelRequest, VercelResponse } from '@vercel/node';
import { PERSONA } from './_lib/persona';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({ probe: 'persona', ok: true, len: PERSONA.length, node: process.version });
}
