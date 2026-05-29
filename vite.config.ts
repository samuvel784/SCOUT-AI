import { defineConfig, loadEnv, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Connect, Plugin } from 'vite'
import { fetchGitHubContext, clearContextCache } from './api/lib/fetchContext'
import { callGeminiAPI, sanitizeOutput } from './api/lib/secure-api'
import { buildSystemPrompt } from './api/lib/persona'

// ─────────────────────────────────────────────────────────────────────────────
// Dev API Proxy — handles /api/chat during development so the Gemini API key
// stays server-side and is NEVER bundled into the client JS.
// ─────────────────────────────────────────────────────────────────────────────

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const apiKey = env.VITE_GEMINI_API_KEY || ''
  if (apiKey) {
    console.log('[dev-proxy] API key loaded (' + apiKey.length + ' chars)')
  } else {
    console.warn('[dev-proxy] WARNING: No API key found in env vars')
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      createDevApiProxy(apiKey, env),
    ],
    build: {
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('react-syntax-highlighter') || id.includes('refractor') || id.includes('prismjs')) return 'highlighter';
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/react-router')) return 'vendor';
            if (id.includes('node_modules/framer-motion') || id.includes('node_modules/lucide-react')) return 'ui';
            if (id.includes('node_modules/react-markdown') || id.includes('node_modules/date-fns') || id.includes('node_modules/unified') || id.includes('node_modules/remark-') || id.includes('node_modules/rehype-') || id.includes('node_modules/mdast') || id.includes('node_modules/hast') || id.includes('node_modules/vfile') || id.includes('node_modules/bail') || id.includes('node_modules/trough') || id.includes('node_modules/property-information') || id.includes('node_modules/space-separated-tokens') || id.includes('node_modules/comma-separated-tokens') || id.includes('node_modules/html-void-elements') || id.includes('node_modules/zwitch') || id.includes('node_modules/ccount') || id.includes('node_modules/decode-named-character-reference') || id.includes('node_modules/character-entities')) return 'markdown';
          },
        },
      },
    },
  }
})

const jsonHeaders = { 'Content-Type': 'application/json' } satisfies Record<string, string>

// ── Dev rate limiter ──
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 20
const rateLimitMap = new Map<string, { tokens: number; lastRefill: number }>()

function getRateLimitBucket(ip: string): { tokens: number; lastRefill: number } {
  const now = Date.now()
  const bucket = rateLimitMap.get(ip)
  if (!bucket || now - bucket.lastRefill >= RATE_LIMIT_WINDOW_MS) {
    return { tokens: RATE_LIMIT_MAX_REQUESTS, lastRefill: now }
  }
  return bucket
}

function checkRateLimit(ip: string): boolean {
  const bucket = getRateLimitBucket(ip)
  const now = Date.now()
  const elapsed = now - bucket.lastRefill
  const refill = Math.floor(elapsed / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_MAX_REQUESTS
  bucket.tokens = Math.min(RATE_LIMIT_MAX_REQUESTS, bucket.tokens + refill)
  bucket.lastRefill = now

  if (bucket.tokens <= 0) return false
  bucket.tokens--
  rateLimitMap.set(ip, bucket)

  if (rateLimitMap.size > 100) {
    const cutoff = now - RATE_LIMIT_WINDOW_MS * 2
    for (const [key, b] of rateLimitMap) {
      if (b.lastRefill < cutoff) rateLimitMap.delete(key)
    }
  }

  return true
}

function createDevApiProxy(apiKey: string, env: Record<string, string>): Plugin {
  return {
    name: 'dev-api-proxy',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/chat', (req: Connect.IncomingMessage, res: import('http').ServerResponse, next: Connect.NextFunction) => {
        handleProxyRequest(req, res, apiKey, env).catch(next)
      })
    },
  }
}

async function handleProxyRequest(
  req: Connect.IncomingMessage,
  res: import('http').ServerResponse,
  apiKey: string,
  env: Record<string, string>
): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    })
    res.end()
    return
  }

  if (req.method !== 'POST') {
    res.writeHead(405, jsonHeaders)
    res.end(JSON.stringify({ error: 'Method not allowed.' }))
    return
  }

  // ── Rate limiting ──
  const ip = (req.headers['x-forwarded-for'] as string || '').split(',')[0].trim() || req.socket.remoteAddress || '127.0.0.1'
  if (!checkRateLimit(ip)) {
    res.writeHead(429, jsonHeaders)
    res.end(JSON.stringify({ error: 'Too many requests. Slow down.' }))
    return
  }

  let body: any
  try {
    body = await parseBody(req)
  } catch (parseErr: unknown) {
    const msg = (parseErr as Error).message
    console.error('[dev-proxy] parseBody failed:', msg)
    res.writeHead(400, jsonHeaders)
    res.end(JSON.stringify({ error: 'Invalid request body.' }))
    return
  }

  const { message, history = [], freshContext } = body

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    res.writeHead(400, jsonHeaders)
    res.end(JSON.stringify({ error: 'Message is required.' }))
    return
  }

  if (message.length > 10000) {
    res.writeHead(400, jsonHeaders)
    res.end(JSON.stringify({ error: 'Message is too long. Keep it under 10,000 characters.' }))
    return
  }

  if (!Array.isArray(history) || !history.every((h: any) => h.role === 'user' || h.role === 'model')) {
    res.writeHead(400, jsonHeaders)
    res.end(JSON.stringify({ error: 'Invalid history format.' }))
    return
  }

  if (!apiKey) {
    console.error('[dev-proxy] GEMINI_API_KEY is not set — check .env file')
    res.writeHead(500, jsonHeaders)
    res.end(JSON.stringify({ error: 'Server configuration error.' }))
    return
  }

  if (freshContext) clearContextCache()

  let context: string
  try {
    context = await fetchGitHubContext({
      username: env.VITE_GITHUB_USERNAME || 'samuvel784',
      repo: env.VITE_GITHUB_REPO || 'AI-Contexts',
      folder: env.VITE_CONTEXT_FOLDER ?? '',
    })
    console.log('[dev-proxy] Context fetched (' + context.length + ' chars)')
  } catch (ctxErr: unknown) {
    const msg = (ctxErr as Error).message
    console.error('[dev-proxy] fetchGitHubContext failed:', msg)
    context = ''
  }

  const systemPrompt = buildSystemPrompt(context)

  const contents = (history as Array<{ role: string; content: string }>).slice(-20).map((h) => ({
    role: h.role,
    parts: [{ text: h.content }],
  }))

  contents.push({
    role: 'user',
    parts: [{ text: message }],
  })

  let responseText: string
  try {
    responseText = await callGeminiAPI(apiKey, systemPrompt, contents)
    console.log('[dev-proxy] Gemini API OK (' + responseText.length + ' chars)')
  } catch (geminiErr: unknown) {
    const err = geminiErr as Error
    const msg = err.message || ''
    console.error('[dev-proxy] callGeminiAPI failed:', msg)
    console.error('[dev-proxy] Stack:', err.stack)
    const userMsg = msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED')
      ? 'Rate limited by API. The AI is retrying automatically — please wait.'
      : 'Something went wrong. Try again.'
    res.writeHead(500, jsonHeaders)
    res.end(JSON.stringify({ error: userMsg }))
    return
  }

  const sanitized = sanitizeOutput(responseText)

  res.writeHead(200, jsonHeaders)
  res.end(JSON.stringify({ response: sanitized }))
}

function parseBody(req: Connect.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString()
      if (raw.length > 50_000) {
        reject(new Error('Request too large'))
        req.destroy()
      }
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'))
      } catch {
        reject(new Error('Invalid JSON'))
      }
    })
    req.on('error', reject)
  })
}


