import { ApiError, BOT_BASE_URL, BOT_TIMEOUT_MS, send } from './client';
import { redactIdentifiers } from './redact';
import type { AssistantAskInput, AssistantReply } from './types';

const MAX_MESSAGE = 500; // matches AskIn.message max_length in the bot

export const assistantApi = {
  /**
   * Sends one turn to POST /bot/ask.
   * - no message and no choice => greeting + role menu
   * - message => free text (long digit runs are removed here first)
   * - choice  => a button value such as "menu:new_request"
   */
  async ask(
    input: AssistantAskInput,
    signal?: AbortSignal,
  ): Promise<{ reply: AssistantReply; redacted: boolean }> {
    let text: string | undefined;
    let redacted = false;

    if (input.message !== undefined) {
      const trimmed = input.message.trim();
      if (!trimmed) {
        throw new ApiError({ message: 'Empty message', status: 400, code: 'CLIENT_VALIDATION' });
      }
      if (input.allowDigits) {
        text = trimmed.slice(0, MAX_MESSAGE);
      } else {
        const r = redactIdentifiers(trimmed);
        text = r.text.slice(0, MAX_MESSAGE);
        redacted = r.redacted;
      }
    }

    const reply = await send<AssistantReply>(BOT_BASE_URL, '/ask', {
      method: 'POST',
      body: {
        session_id: input.sessionId,
        role: input.role,
        message: text,
        choice: input.choice,
      },
      signal,
      timeoutMs: BOT_TIMEOUT_MS,
      retries: 0,
      skipUnauthorizedHandler: true,
    });
    return { reply, redacted };
  },
};