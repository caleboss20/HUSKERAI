/** Survives screen remounts (React Strict Mode) so voice text reaches chat. */

export type ChatGateSeed = {
  userText: string;
  /** Prefer local-language reply when available (Khaya). */
  assistantText?: string | null;
};

let pendingGateSeed: ChatGateSeed | null = null;

export function setPendingGateSeed(
  textOrSeed: string | ChatGateSeed | null,
) {
  if (!textOrSeed) {
    pendingGateSeed = null;
    return;
  }
  if (typeof textOrSeed === 'string') {
    const userText = textOrSeed.trim();
    pendingGateSeed = userText ? { userText } : null;
    return;
  }
  const userText = textOrSeed.userText?.trim() ?? '';
  pendingGateSeed = userText
    ? {
        userText,
        assistantText: textOrSeed.assistantText?.trim() || null,
      }
    : null;
}

export function getPendingGateSeed(): ChatGateSeed | null {
  return pendingGateSeed;
}

export function clearPendingGateSeed() {
  pendingGateSeed = null;
}
