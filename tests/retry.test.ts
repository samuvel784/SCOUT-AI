import { describe, expect, it } from 'vitest';
import { extractRetryDelay } from '../api/_lib/retry';

describe('extractRetryDelay', () => {
  it('parses "retry in Ns" from an error message', () => {
    expect(extractRetryDelay('Please retry in 12.5s', 1000)).toBe(12_500);
  });

  it('falls back when no delay is present', () => {
    expect(extractRetryDelay('rate limited', 750)).toBe(750);
  });

  it('ignores absurd delays', () => {
    expect(extractRetryDelay('retry in 999s', 500)).toBe(500);
  });
});
