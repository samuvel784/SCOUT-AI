function sanitizeContext(text: string): string {
  return text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2028-\u202F\uFEFF]/g, '')
    .trim();
}

interface GitHubConfig {
  username: string;
  repo: string;
  folder: string;
}

const DEFAULT_CONFIG: GitHubConfig = {
  username: 'samuvel784',
  repo: 'AI-Contexts',
  folder: '',
};

interface CacheEntry {
  data: string;
  timestamp: number;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL = 5 * 60 * 1000;

function cacheKey(config: GitHubConfig): string {
  return `${config.username}/${config.repo}/${config.folder}`;
}

export async function fetchGitHubContext(config?: Partial<GitHubConfig>): Promise<string> {
  const resolved: GitHubConfig = {
    username: config?.username || DEFAULT_CONFIG.username,
    repo: config?.repo || DEFAULT_CONFIG.repo,
    folder: config?.folder !== undefined ? config.folder : DEFAULT_CONFIG.folder,
  };
  const key = cacheKey(resolved);
  const now = Date.now();

  const cached = cache.get(key);
  if (cached && now - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  const folderPath = resolved.folder ? `/${resolved.folder}` : '';
  const apiUrl = `https://api.github.com/repos/${resolved.username}/${resolved.repo}/contents${folderPath}`;
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github.v3+json',
    'User-Agent': 'scout-ai/1.0',
  };

  try {
    const listController = new AbortController();
    const listTimeout = setTimeout(() => listController.abort(), 15_000);
    const listResp = await fetch(apiUrl, { headers, signal: listController.signal });
    clearTimeout(listTimeout);
    if (listResp.status === 404) {
      cache.set(key, { data: '', timestamp: now });
      return '';
    }
    if (!listResp.ok) {
      throw new Error(`GitHub API error: ${listResp.status}`);
    }

    const files: Array<{ name: string; download_url: string | null; type: string }> = await listResp.json();
    const mdFiles = files.filter(f => f.type === 'file' && f.name.endsWith('.md'));

    if (mdFiles.length === 0) {
      cache.set(key, { data: '', timestamp: now });
      return '';
    }

    const contents = await Promise.all(
      mdFiles.map(async f => {
        if (!f.download_url) return `=== ${f.name} ===\n(file not available)`;
        const fileController = new AbortController();
        const fileTimeout = setTimeout(() => fileController.abort(), 15_000);
        const resp = await fetch(f.download_url, { headers: { 'User-Agent': 'scout-ai/1.0' }, signal: fileController.signal });
        clearTimeout(fileTimeout);
        const text = resp.ok ? await resp.text() : '(failed to fetch)';
        return `=== ${f.name} ===\n${sanitizeContext(text)}`;
      })
    );

    const combined = contents.join('\n\n');
    cache.set(key, { data: combined, timestamp: now });
    return combined;
  } catch {
    if (cached) return cached.data;
    return '';
  }
}

export async function fetchContextFileNames(config?: Partial<GitHubConfig>): Promise<string[]> {
  const resolved: GitHubConfig = {
    username: config?.username || DEFAULT_CONFIG.username,
    repo: config?.repo || DEFAULT_CONFIG.repo,
    folder: config?.folder !== undefined ? config.folder : DEFAULT_CONFIG.folder,
  };

  const folderPath = resolved.folder ? `/${resolved.folder}` : '';
  const apiUrl = `https://api.github.com/repos/${resolved.username}/${resolved.repo}/contents${folderPath}`;
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github.v3+json',
    'User-Agent': 'scout-ai/1.0',
  };

  try {
    const listController = new AbortController();
    const listTimeout = setTimeout(() => listController.abort(), 15_000);
    const listResp = await fetch(apiUrl, { headers, signal: listController.signal });
    clearTimeout(listTimeout);

    if (!listResp.ok) return [];

    const files: Array<{ name: string; type: string }> = await listResp.json();
    return files.filter(f => f.type === 'file' && f.name.endsWith('.md')).map(f => f.name);
  } catch {
    return [];
  }
}

export function clearContextCache(): void {
  cache.clear();
}

