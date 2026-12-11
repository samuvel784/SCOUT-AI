import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleChat } from './_lib/chat-core';

// Allow the streamed answer a little room on Pro plans; Hobby caps this lower.
export const config = { maxDuration: 60 };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const apiKeys = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_1,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY_4,
  ].filter((key): key is string => !!key);

  await handleChat(
    {
      method: req.method,
      url: req.url,
      headers: req.headers as Record<string, string | string[] | undefined>,
      body: req.body,
      socket: req.socket,
    },
    res,
    {
      apiKeys,
      vercelUrl: process.env.VERCEL_URL,
    },
  );
}
