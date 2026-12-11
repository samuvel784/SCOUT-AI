import { describe, expect, it } from 'vitest';
import { normalizeHistory } from '../src/lib/history';

const msg = (role: 'user' | 'model', content: string, extra: Record<string, unknown> = {}) => ({
  role,
  content,
  ...extra,
});

describe('normalizeHistory', () => {
  it('drops the leading welcome (model) turn', () => {
    const result = normalizeHistory([msg('model', 'Welcome!'), msg('user', 'Hi')], 8);
    expect(result).toEqual([]);
  });

  it('keeps alternating user/model turns and drops trailing user', () => {
    const result = normalizeHistory(
      [
        msg('model', 'Welcome'),
        msg('user', 'Q1'),
        msg('model', 'A1'),
        msg('user', 'Q2'),
      ],
      8,
    );
    expect(result).toEqual([
      { role: 'user', content: 'Q1' },
      { role: 'model', content: 'A1' },
    ]);
  });

  it('skips empty, error and streaming messages', () => {
    const result = normalizeHistory(
      [
        msg('user', 'Q1'),
        msg('model', 'A1'),
        msg('user', ''),
        msg('model', 'oops', { isError: true }),
        msg('model', 'partial', { isStreaming: true }),
        msg('user', 'Q2'),
        msg('model', 'A2'),
      ],
      8,
    );
    expect(result).toEqual([
      { role: 'user', content: 'Q1' },
      { role: 'model', content: 'A1' },
      { role: 'user', content: 'Q2' },
      { role: 'model', content: 'A2' },
    ]);
  });

  it('enforces alternation and applies the window', () => {
    const result = normalizeHistory(
      [
        msg('user', 'Q1'),
        msg('model', 'A1'),
        msg('user', 'Q2'),
        msg('model', 'A2'),
        msg('user', 'Q3'),
        msg('model', 'A3'),
      ],
      2,
    );
    expect(result).toEqual([
      { role: 'user', content: 'Q3' },
      { role: 'model', content: 'A3' },
    ]);
  });
});
