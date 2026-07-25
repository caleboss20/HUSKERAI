/** Survives screen remounts (React Strict Mode) so voice text reaches chat. */
let pendingGateSeed: string | null = null;

export function setPendingGateSeed(text: string | null) {
  pendingGateSeed = text?.trim() ? text.trim() : null;
}

export function getPendingGateSeed() {
  return pendingGateSeed;
}

export function clearPendingGateSeed() {
  pendingGateSeed = null;
}
