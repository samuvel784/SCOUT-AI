const ALLOWED_ORIGINS: (string | RegExp)[] = [
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/,
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:3000',
  /^https?:\/\/localhost(:\d+)?$/,
  /^https?:\/\/127\.0\.0\.1(:\d+)?$/,
];

export function setCorsHeaders(
  origin: string | undefined,
  setHeader: (key: string, value: string) => void,
  vercelUrl?: string,
): boolean {
  const origins = [...ALLOWED_ORIGINS];
  if (vercelUrl) origins.unshift(`https://${vercelUrl}`);

  const allowed = origins.some((a) =>
    typeof a === 'string' ? a === origin : a.test(origin || ''),
  );

  if (origin && allowed) {
    setHeader('Access-Control-Allow-Origin', origin);
    setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    setHeader('Access-Control-Allow-Headers', 'Content-Type');
    setHeader('Access-Control-Max-Age', '86400');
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

/** True when the request comes from the same host (custom domains, proxies). */
export function isSameOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!origin || !host) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = host.split(',')[0]!.trim().toLowerCase();
    return originHost === requestHost;
  } catch {
    return false;
  }
}
