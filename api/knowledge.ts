import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleKnowledge } from './_lib/knowledge-core';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  await handleKnowledge(
    {
      method: req.method,
      url: req.url,
      headers: req.headers as Record<string, string | string[] | undefined>,
      socket: req.socket,
    },
    res,
    { vercelUrl: process.env.VERCEL_URL },
  );
}
