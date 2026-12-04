import { ApiError, BOT_BASE_URL, BOT_TIMEOUT_MS, send } from './client';
import { prepareAssistantMessage } from './redact';
import type { AssistantAskInput } from './types';

export const assistantApi = {
  async ask<T = unknown>(
    input: AssistantAskInput,
    signal?: AbortSignal,
  ): Promise<{ reply: T; redacted: boolean }> {
    const trimmed = input.message.trim();
    if (!trimmed) {
      throw new ApiError({ message: 'Empty message', status: 400, code: 'CLIENT_VALIDATION' });
    }
    const { text, redacted } = prepareAssistantMessage(trimmed);

    const reply = await send<T>(BOT_BASE_URL, '/ask', {
      method: 'POST',
      body: { message: text, sessionId: input.sessionId },
      signal,
      timeoutMs: BOT_TIMEOUT_MS,
      retries: 0,
      skipUnauthorizedHandler: true,
    });
    return { reply, redacted };
  },
};