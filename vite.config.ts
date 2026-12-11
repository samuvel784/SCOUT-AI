import { defineConfig, loadEnv, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleChat, type ChatResponseLike } from './api/lib/chat-core'
import { handleKnowledge } from './api/lib/knowledge-core'

const MAX_BODY_BYTES = 8 * 1024 * 1024

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const apiKeys = [
    env.GEMINI_API_KEY,
    env.GEMINI_API_KEY_1,
    env.GEMINI_API_KEY_2,
    env.GEMINI_API_KEY_3,
    env.GEMINI_API_KEY_4,
  ].filter(Boolean)

  // Only the dev server uses these keys; stay quiet during `vite build`.
  if (command === 'serve') {
    if (apiKeys.length > 0) {
      console.log(`[dev-api] ${apiKeys.length} API key(s) loaded`)
    } else {
      console.warn('[dev-api] WARNING: No GEMINI_API_KEY found. Add it to your .env file.')
    }
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      createApiProxy(apiKeys),
    ],
    server: {
      // User knowledge files can be locked by sync tools (OneDrive/antivirus).
      // Watching them crashes Vite with EBUSY, and they aren't part of the
      // client bundle, so exclude the folder from the dev watcher.
      watch: {
        ignored: ['**/context/**'],
      },
    },
    build: {
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('react-syntax-highlighter') || id.includes('refractor') || id.includes('prismjs')) return 'highlighter'
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) return 'vendor'
            if (id.includes('node_modules/framer-motion') || id.includes('node_modules/lucide-react')) return 'ui'
            if (id.includes('node_modules/react-markdown') || id.includes('node_modules/date-fns') || id.includes('node_modules/unified') || id.includes('node_modules/remark-') || id.includes('node_modules/rehype-') || id.includes('node_modules/mdast') || id.includes('node_modules/hast') || id.includes('node_modules/vfile') || id.includes('node_modules/bail') || id.includes('node_modules/trough') || id.includes('node_modules/property-information') || id.includes('node_modules/space-separated-tokens') || id.includes('node_modules/comma-separated-tokens') || id.includes('node_modules/html-void-elements') || id.includes('node_modules/zwitch') || id.includes('node_modules/ccount') || id.includes('node_modules/decode-named-character-reference') || id.includes('node_modules/character-entities')) return 'markdown'
          },
        },
      },
    },
  }
})

function createApiProxy(apiKeys: string[]): Plugin {
  return {
    name: 'dev-api-proxy',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/chat', (req: IncomingMessage, res: ServerResponse) => {
        void (async () => {
          try {
            const body = req.method === 'POST' ? await readJsonBody(req) : undefined
            await handleChat(
              {
                method: req.method,
                url: req.url,
                headers: req.headers as Record<string, string | string[] | undefined>,
                body,
                socket: req.socket,
              },
              res as unknown as ChatResponseLike,
              { apiKeys },
            )
          } catch (err) {
            const message = (err as Error).message || 'Invalid request body.';
            if (!res.headersSent && !res.writableEnded) {
              const tooLarge = /too large/i.test(message);
              res.statusCode = tooLarge ? 413 : 400;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({
                success: false,
                error: tooLarge ? 'Request too large.' : 'Invalid request body.',
              }));
            }
          }
        })()
      })

      server.middlewares.use('/api/knowledge', (req: IncomingMessage, res: ServerResponse) => {
        void (async () => {
          try {
            await handleKnowledge(
              {
                method: req.method,
                url: req.url,
                headers: req.headers as Record<string, string | string[] | undefined>,
                socket: req.socket,
              },
              res as unknown as ChatResponseLike,
              {},
            )
          } catch {
            if (!res.headersSent && !res.writableEnded) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify({ ok: false, error: 'Knowledge unavailable.' }))
            }
          }
        })()
      })
    },
  }
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = ''
    let settled = false

    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString()
      if (raw.length > MAX_BODY_BYTES && !settled) {
        settled = true
        reject(new Error('Request too large.'))
        req.destroy()
      }
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      try {
        resolve(JSON.parse(raw || '{}'))
      } catch {
        reject(new Error('Invalid JSON body.'))
      }
    })
    req.on('error', (err) => {
      if (settled) return
      settled = true
      reject(err)
    })
  })
}
