import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';

const req = createRequire(import.meta.url);

export default function handler(_request: VercelRequest, res: VercelResponse) {
  const result: Record<string, unknown> = { node: process.version, cwd: process.cwd() };

  try {
    result.files = (readdirSync(process.cwd(), { recursive: true }) as string[])
      .map(String)
      .slice(0, 120);
  } catch (err) {
    result.files = 'ERR ' + (err as Error).message;
  }

  for (const spec of ['./_lib/persona', './_lib/persona.js', '../_lib/persona', './lib/persona']) {
    try {
      const mod = req(spec) as Record<string, unknown>;
      result[spec] = 'OK keys=' + Object.keys(mod).join(',');
    } catch (err) {
      const e = err as NodeJS.ErrnoException;
      result[spec] = `${e.code || 'ERR'}: ${e.message}`;
    }
  }

  res.status(200).json(result);
}
