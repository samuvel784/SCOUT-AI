const ALLOWED_ORIGINS: (string | RegExp)[] = [
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/,
  'http://localhost:5173',
  'http://localhost:4173',
  /^https?:\/\/localhost(:\d+)?$/,
];

export function setCorsHeaders(
  origin: string | undefined,
  setHeader: (key: string, value: string) => void,
  vercelUrl?: string,
): boolean {
  const origins = [...ALLOWED_ORIGINS];
  if (vercelUrl) {
    origins.unshift(`https://${vercelUrl}`);
  }

  const allowed = origins.some(a =>
    typeof a === 'string' ? a === origin : a.test(origin || ''),
  );

  if (origin && allowed) {
    setHeader('Access-Control-Allow-Origin', origin);
    setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    setHeader('Access-Control-Allow-Headers', 'Content-Type');
    setHeader('Vary', 'Origin');
  }

  return allowed;
}

export function setSecurityHeaders(setHeader: (key: string, value: string) => void): void {
  setHeader('X-Content-Type-Options', 'nosniff');
  setHeader('X-Frame-Options', 'DENY');
  setHeader('Referrer-Policy', 'no-referrer');
  setHeader('X-XSS-Protection', '0');
}
