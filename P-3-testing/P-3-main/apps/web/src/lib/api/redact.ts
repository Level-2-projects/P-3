const MAX_BOT_MESSAGE_LENGTH = 1_000;
const DIGIT = '[0-9\\u0660-\\u0669\\u06F0-\\u06F9]';
const IDENTIFIER_RUN = new RegExp(`${DIGIT}(?:[\\s\\-.]?${DIGIT}){9,}`, 'g');

export function redactIdentifiers(text: string): { text: string; redacted: boolean } {
  let redacted = false;
  const out = text.replace(IDENTIFIER_RUN, () => {
    redacted = true;
    return '[removed]';
  });
  return { text: out, redacted };
}

export function prepareAssistantMessage(rawMessage: string): { text: string; redacted: boolean } {
  const trimmed = rawMessage.trim().slice(0, MAX_BOT_MESSAGE_LENGTH);
  return redactIdentifiers(trimmed);
}