// ── Typed error classes for Gemini API errors ──

import { PERSONA_FINGERPRINTS } from './persona';

export enum ErrorCode {
  Auth = 'AUTH_FAILURE',
  Forbidden = 'FORBIDDEN',
  NotFound = 'NOT_FOUND',
  BadRequest = 'BAD_REQUEST',
  RateLimited = 'RATE_LIMITED',
  QuotaExhausted = 'QUOTA_EXHAUSTED',
  ServiceUnavailable = 'SERVICE_UNAVAILABLE',
  Timeout = 'TIMEOUT',
  Network = 'NETWORK_ERROR',
  NoResponse = 'NO_RESPONSE',
  LeakedPrompt = 'LEAKED_PROMPT',
  Internal = 'INTERNAL_ERROR',
}

export class GeminiApiError extends Error {
  /** True when a streaming response had already started before this error. */
  public partial = false;

  constructor(
    message: string,
    public readonly code: ErrorCode,
    public readonly httpStatus?: number,
    public readonly retryAfterMs?: number,
    public readonly modelTried?: string,
  ) {
    super(message);
    this.name = 'GeminiApiError';
  }
}

// ── Error type for structured responses ──

export function errorType(err: unknown): string {
  if (err instanceof GeminiApiError) {
    switch (err.code) {
      case ErrorCode.Auth:
      case ErrorCode.Forbidden:
        return 'INVALID_API_KEY';
      case ErrorCode.RateLimited:
      case ErrorCode.QuotaExhausted:
        return 'RATE_LIMIT';
      case ErrorCode.NotFound:
        return 'MODEL_NOT_FOUND';
      case ErrorCode.BadRequest:
        return 'BAD_REQUEST';
      case ErrorCode.Timeout:
        return 'TIMEOUT';
      default:
        return 'UNKNOWN_ERROR';
    }
  }
  return 'UNKNOWN_ERROR';
}

export function errorHttpStatus(err: unknown): number {
  if (err instanceof GeminiApiError) {
    switch (err.code) {
      case ErrorCode.QuotaExhausted:
      case ErrorCode.RateLimited:
        return 429;
      case ErrorCode.NotFound:
        return 404;
      case ErrorCode.ServiceUnavailable:
        return 503;
      case ErrorCode.Timeout:
        return 504;
      case ErrorCode.Auth:
        return 401;
      case ErrorCode.Forbidden:
        return 403;
      case ErrorCode.BadRequest:
        return 400;
      default:
        return 500;
    }
  }
  return 500;
}

// ── Friendly user-facing messages ──

export function friendlyErrorMessage(err: unknown): string {
  if (err instanceof GeminiApiError) {
    switch (err.code) {
      case ErrorCode.QuotaExhausted:
        return 'The AI has hit its daily limit. Please try again later.';
      case ErrorCode.RateLimited:
        if (err.retryAfterMs) return `Too many questions at once. Try again in ${Math.ceil(err.retryAfterMs / 1000)} seconds.`;
        return 'Too many requests. Please wait a moment and try again.';
      case ErrorCode.Auth:
        return 'The AI service could not be authenticated. Please check the API key configuration.';
      case ErrorCode.Forbidden:
        return 'Access to the AI service was denied. Please check permissions.';
      case ErrorCode.NotFound:
        return 'The requested AI model was not found. Please check configuration.';
      case ErrorCode.BadRequest:
        return "Couldn't process that request. Try rephrasing.";
      case ErrorCode.ServiceUnavailable:
        return 'The AI service is temporarily down. Please try again in a few seconds.';
      case ErrorCode.Timeout:
        return 'The request timed out. Please try again.';
      case ErrorCode.Network:
        return 'A network error occurred. Please check your connection and try again.';
      case ErrorCode.NoResponse:
        return 'The AI returned an empty response. Please try again.';
      case ErrorCode.LeakedPrompt:
        return "I'm here to answer questions about Sam's work. What would you like to know?";
      default:
        return 'Something went wrong. Please try again.';
    }
  }

  const msg = err instanceof Error ? err.message : String(err);

  if (msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED')) {
    return 'The AI has hit its daily limit. Please try again later.';
  }
  if (msg.includes('rate_limit') || msg.includes('429')) {
    return 'Too many requests. Please wait a moment and try again.';
  }
  if (msg.includes('401') || msg.includes('auth') || msg.includes('API key')) {
    return 'The AI service could not be authenticated. Please check configuration.';
  }
  if (msg.includes('403')) {
    return 'Access to the AI service was denied.';
  }
  if (msg.includes('404')) {
    return 'The requested AI model was not found.';
  }
  if (msg.includes('503') || msg.includes('502')) {
    return 'The AI service is temporarily down. Please try again in a few seconds.';
  }
  if (msg.includes('timed out') || msg.includes('timeout') || msg.includes('504')) {
    return 'The request timed out. Please try again.';
  }
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('connection') || msg.includes('ECONNREFUSED') || msg.includes('ENOTFOUND')) {
    return 'A network error occurred. Please check your connection.';
  }
  if (msg.includes('400')) {
    return "Couldn't process that. Try rephrasing.";
  }

  return 'Something went wrong. Please try again.';
}

// ── Output sanitization ──

export function sanitizeOutput(text: string): string {
  return text
    .replace(/\0/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export function containsSystemPrompt(text: string): boolean {
  const normalized = text.toLowerCase();
  return PERSONA_FINGERPRINTS.some((fp) => normalized.includes(fp.toLowerCase()));
}
