import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getContextFileList } from './_lib/context';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const files = getContextFileList(true);
    res.status(200).json({ probe: 'context', ok: true, count: files.length, node: process.version });
  } catch (err) {
    res.status(500).json({ probe: 'context', ok: false, error: (err as Error).message, stack: (err as Error).stack });
  }
}
