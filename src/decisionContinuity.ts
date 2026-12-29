// A user-selected question can survive the Dodo round trip in the same tab.
// It is not account cloud memory, is never sent to Dodo, is restored only for
// the same authenticated user, and expires after two hours or one read.
type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const key = 'life-pulse-checkout-decision-v1';
const ttl = 2 * 60 * 60 * 1000;
const getStore = (): StorageLike | null => {
  try { return window.sessionStorage; } catch { return null; }
};
export function clearCheckoutDecision(store: StorageLike | null = getStore()) {
  try { store?.removeItem(key); } catch { /* local storage is optional */ }
}
export function retainDecisionForCheckout(userId: string, question: string, store: StorageLike | null = getStore(), now = Date.now()) {
  const trimmed = question.trim().slice(0, 1000);
  if (!userId || !trimmed) { clearCheckoutDecision(store); return; }
  try { store?.setItem(key, JSON.stringify({ userId, question: trimmed, expiresAt: now + ttl })); } catch { /* checkout remains usable */ }
}
export function restoreCheckoutDecision(userId: string, store: StorageLike | null = getStore(), now = Date.now()): string | null {
  try {
    const raw = store?.getItem(key);
    clearCheckoutDecision(store);
    if (!raw) return null;
    const value = JSON.parse(raw);
    return Boolean(userId) && value.userId === userId && typeof value.question === 'string'
      && Number.isFinite(value.expiresAt) && value.expiresAt > now && value.expiresAt <= now + ttl
      ? value.question.trim().slice(0, 1000) || null : null;
  } catch { return null; }
}
// Only transfer an explicit provider action, never an entire answer, a fallback,
// or an inference. The user still confirms and edits it in Today before saving.
export function decisionNextMove(content: string): string | null {
  for (const line of content.split(/\r?\n/)) {
    const cleaned = line.trim().replace(/^#{1,6}\s+/, '').replace(/\*\*/g, '');
    const match = cleaned.match(/^NEXT MOVE\s*:\s*(.+)$/i);
    if (match && match[1].trim().length >= 5) return match[1].trim().slice(0, 300);
  }
  return null;
}
