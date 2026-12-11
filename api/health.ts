import type { VercelRequest, VercelResponse } from '@vercel/node';
import { readdirSync } from 'node:fs';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  let files: string[] = [];
  try {
    files = (readdirSync(process.cwd(), { recursive: true }) as string[])
      .map(String)
      .filter((f) => /(^|[\\/])(api|_lib|context|lib)([\\/]|$)/.test(f))
      .slice(0, 100);
  } catch (err) {
    files = ['ERR ' + (err as Error).message];
  }

  res.status(200).json({
    status: 'ok',
    geminiKeyPresent: !!process.env.GEMINI_API_KEY,
    knowledgeSource: 'context/',
    streaming: true,
    models: ['gemini-2.5-flash', 'gemini-2.0-flash'],
    diag: { cwd: process.cwd(), node: process.version, files },
  });
}
