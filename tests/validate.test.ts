import { describe, expect, it } from 'vitest';
import { validateChatRequest } from '../api/_lib/validate';

describe('validateChatRequest', () => {
  it('accepts a valid request', () => {
    const result = validateChatRequest({
      message: '  Hello  ',
      history: [{ role: 'user', content: 'Hi' }],
      freshContext: true,
    });
    expect('status' in result).toBe(false);
    if (!('status' in result)) {
      expect(result.message).toBe('Hello');
      expect(result.freshContext).toBe(true);
    }
  });

  it('rejects empty and oversized messages', () => {
    expect(validateChatRequest({ message: '   ' })).toMatchObject({ status: 400 });
    expect(validateChatRequest({ message: 'x'.repeat(10_001) })).toMatchObject({ status: 400 });
  });

  it('rejects malformed history', () => {
    expect(validateChatRequest({ message: 'Hi', history: 'nope' })).toMatchObject({ status: 400 });
    expect(validateChatRequest({ message: 'Hi', history: [{ role: 'system', content: 'x' }] })).toMatchObject({ status: 400 });
  });

  it('normalizes a data URL image', () => {
    const result = validateChatRequest({
      message: 'What is this?',
      image: {
        mimeType: 'image/png',
        data: 'data:image/png;base64,iVBORw0KGgo=',
      },
    });
    expect('status' in result).toBe(false);
    if (!('status' in result)) {
      expect(result.image).toEqual({ mimeType: 'image/png', data: 'iVBORw0KGgo=' });
    }
  });

  it('rejects unsupported image types', () => {
    expect(
      validateChatRequest({ message: 'Hi', image: { mimeType: 'image/svg+xml', data: 'abc' } }),
    ).toMatchObject({ status: 400 });
  });
});
