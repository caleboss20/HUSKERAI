/**
 * Tiny pub-sub so the API client (which must not import AppContext - that would be circular)
 * can signal "the session is dead, sign the user out" without threading error handling through
 * every screen's call site. AppContext subscribes once, on mount.
 */
type Listener = () => void;

const listeners = new Set<Listener>();

export function onSessionExpired(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitSessionExpired() {
  listeners.forEach((listener) => listener());
}
