import { GoogleGenAI } from '@google/genai';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export const GEMINI_MODEL = 'gemini-helium';

export function extractGeminiErrorMessage(err: unknown): {
  message: string;
  status: number;
} {
  if (err instanceof Error) {
    const raw = err.message || 'Could not reach the planning helper right now.';
    if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(raw)) {
      return {
        message: 'The AI service key needs to be checked in Settings > Secrets.',
        status: 503,
      };
    }
    if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
      return {
        message: 'The planning helper is busy for a moment. Please try again shortly.',
        status: 429,
      };
    }
    return { message: raw, status: 500 };
  }
  return {
    message: 'Could not reach the planning helper right now.',
    status: 500,
  };
}
