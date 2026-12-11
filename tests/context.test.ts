import { describe, expect, it } from 'vitest';
import { selectRelevantContext, type ContextDoc } from '../api/_lib/context';

const doc = (name: string, content: string): ContextDoc => ({ name, content, size: content.length });

describe('selectRelevantContext', () => {
  it('returns empty for no docs', () => {
    expect(selectRelevantContext([], 'hello')).toEqual({ context: '', citations: [] });
  });

  it('includes everything when the knowledge base is small', () => {
    const docs = [doc('about.md', 'Sam is a developer.'), doc('projects.md', 'Sam built TypeFlow.')];
    const result = selectRelevantContext(docs, 'What did Sam build?');
    expect(result.citations).toEqual(['about.md', 'projects.md']);
    expect(result.context).toContain('=== about.md ===');
  });

  it('prioritizes the most relevant document when over budget', () => {
    const filler = 'x'.repeat(13_000);
    const docs = [
      doc('projects.md', `${filler} TypeFlow is a typing trainer.`),
      doc('hobbies.md', `${filler} Sam likes chess.`),
    ];
    const result = selectRelevantContext(docs, 'Tell me about TypeFlow');
    expect(result.citations[0]).toBe('projects.md');
    expect(result.context.length).toBeLessThanOrEqual(24_000);
  });
});
