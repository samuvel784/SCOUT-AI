import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({
    status: 'ok',
    geminiKeyPresent: !!process.env.GEMINI_API_KEY,
    githubConfigured: !!(process.env.GITHUB_USERNAME && process.env.GITHUB_REPO),
    cacheEnabled: true,
    models: ['gemini-2.5-flash', 'gemini-2.0-flash'],
  });
}
