import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LOCAL_CONTEXT_FILES } from './context.generated';

// ─────────────────────────────────────────────────────────────────────────────
// Local knowledge loader
//
// Knowledge lives in the project's `context/` folder as .md files. Nothing is
// fetched from the network and the raw content is never sent to the browser.
//
// - Local dev: files are read from disk on every request (edit + refresh).
// - Vercel: files are baked into a generated module at build time.
// ─────────────────────────────────────────────────────────────────────────────

export interface ContextDoc {
  name: string;
  content: string;
  size: number;
}

const MAX_DOC_CHARS = 9_000;
const MAX_TOTAL_CONTEXT_CHARS = 24_000;
const CONTEXT_DIR = 'context';

function sanitizeContext(text: string): string {
  return text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028-\u202F\uFEFF]/g, '')
    .trim();
}

function isContextFile(name: string): boolean {
  return name.endsWith('.md') && !name.startsWith('_');
}

function toDoc(name: string, raw: string): ContextDoc {
  const content = sanitizeContext(raw).slice(0, MAX_DOC_CHARS);
  return { name, content, size: content.length };
}

function loadFromDisk(): ContextDoc[] {
  const dir = join(process.cwd(), CONTEXT_DIR);
  const names = readdirSync(dir).filter(isContextFile).sort();
  return names.map((name) => toDoc(name, readFileSync(join(dir, name), 'utf8')));
}

let cache: { docs: ContextDoc[]; timestamp: number } | null = null;
const CACHE_TTL = 10 * 60 * 1000;

/** Returns every knowledge document that has content. */
export function loadContextDocs(options?: { fresh?: boolean }): ContextDoc[] {
  const now = Date.now();
  if (!options?.fresh && cache && now - cache.timestamp < CACHE_TTL) {
    return cache.docs;
  }

  let docs: ContextDoc[];
  // Prefer reading from disk (works in dev and when Vercel includes the folder).
  // Fall back to the generated build-time snapshot on serverless.
  try {
    docs = loadFromDisk();
  } catch {
    docs = LOCAL_CONTEXT_FILES.map((f) => toDoc(f.name, f.content));
  }

  docs = docs.filter((d) => d.content.trim().length > 0);
  cache = { docs, timestamp: now };
  return docs;
}

export function clearContextCache(): void {
  cache = null;
}

export function getContextFileList(fresh = false): Array<{ name: string; size: number }> {
  return loadContextDocs({ fresh }).map((d) => ({ name: d.name, size: d.size }));
}

// ─────────────────────────────────────────────────────────────────────────────
// Lightweight retrieval — pick the most relevant notes for a question
// ─────────────────────────────────────────────────────────────────────────────

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'than', 'so', 'to', 'of', 'in', 'on',
  'for', 'with', 'about', 'as', 'at', 'by', 'from', 'into', 'is', 'are', 'was', 'were', 'be',
  'been', 'being', 'do', 'does', 'did', 'can', 'could', 'would', 'should', 'will', 'shall',
  'may', 'might', 'must', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'my', 'your',
  'his', 'her', 'its', 'our', 'their', 'this', 'that', 'these', 'those', 'what', 'which',
  'who', 'whom', 'how', 'when', 'where', 'why', 'tell', 'show', 'please', 'sam', 'sams',
  'samuvel', 'project', 'projects', 'work', 'works', 'more', 'any', 'all', 'have', 'has',
  'had', 'not', 'no', 'yes', 'up', 'out', 'get', 'got', 'make', 'made', 'use', 'used',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s+#.-]/g, ' ')
    .split(/[\s._-]+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

function scoreDoc(doc: ContextDoc, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const content = doc.content.toLowerCase();
  const name = doc.name.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    score += countOccurrences(content, token);
    if (name.includes(token)) score += 8;
  }
  return score;
}

export interface SelectedContext {
  context: string;
  citations: string[];
}

/**
 * Selects the most relevant documents for a question within a character
 * budget. When the whole knowledge base is small, everything is included.
 */
export function selectRelevantContext(docs: ContextDoc[], query: string): SelectedContext {
  if (docs.length === 0) return { context: '', citations: [] };

  const total = docs.reduce((sum, d) => sum + d.size, 0);
  let selected: ContextDoc[];

  if (total <= MAX_TOTAL_CONTEXT_CHARS) {
    selected = docs;
  } else {
    const tokens = tokenize(query);
    const ranked = docs
      .map((doc) => ({ doc, score: scoreDoc(doc, tokens) }))
      .sort((a, b) => b.score - a.score || a.doc.name.localeCompare(b.doc.name));

    selected = [];
    let used = 0;
    for (const { doc } of ranked) {
      if (selected.length > 0 && used + doc.size > MAX_TOTAL_CONTEXT_CHARS) continue;
      selected.push(doc);
      used += doc.size;
      if (used >= MAX_TOTAL_CONTEXT_CHARS) break;
    }
  }

  const context = selected
    .map((d) => `=== ${d.name} ===\n${d.content}`)
    .join('\n\n')
    .slice(0, MAX_TOTAL_CONTEXT_CHARS);

  return { context, citations: selected.map((d) => d.name) };
}
