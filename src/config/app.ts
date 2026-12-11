export const MAX_CHARACTERS = 4_000;
export const CONTEXT_WINDOW_SIZE = 8;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/** Generic follow-up suggestions shown under the latest answer. */
export const QUICK_REPLIES = [
  'Tell me more',
  'Show all projects',
  "What's Sam's tech stack?",
  'How can I contact Sam?',
];

/** Builds a handful of opening questions derived from the loaded note names. */
export function buildStarterPrompts(fileNames: string[]): string[] {
  const topics = fileNames
    .map((name) => name.replace(/\.md$/i, '').replace(/[-_]+/g, ' ').trim())
    .filter(Boolean)
    .filter((name) => !/^(readme|about|index|notes?|info)$/i.test(name));

  const prompts = topics.slice(0, 3).map((topic) => `Tell me about ${topic}`);
  const base = ["What projects has Sam built?", "What's Sam's tech stack?"];
  return [...new Set([...prompts, ...base])].slice(0, 4);
}
