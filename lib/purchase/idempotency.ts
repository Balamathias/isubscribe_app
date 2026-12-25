/**
 * Idempotency-key lifecycle for purchase POSTs. Pure (no imports) so it can be asserted from node.
 *
 * Rules
 *  - ONE key per confirmed attempt (the customer pressed the final confirm control).
 *  - The same key is reused for network-level retries of that attempt (timeouts, dropped connection,
 *    5xx/unknown outcome, pending) because the server may already have acted on it.
 *  - A NEW key is minted when the attempt reached a definitive answer (success, failed, contract
 *    errors like PRICE_CHANGED) or when the purchase fingerprint (what is being bought) changes.
 */
export type KeyFactory = () => string

export const defaultKeyFactory: KeyFactory = () => {
  const c: any = typeof globalThis !== 'undefined' ? (globalThis as any).crypto : undefined
  if (c?.randomUUID) return c.randomUUID()
  const rnd = () => Math.random().toString(36).slice(2, 12)
  return 'm-' + Date.now().toString(36) + '-' + rnd() + rnd() + rnd()
}

export interface AttemptStore {
  /** Key for the attempt about to be sent. Reuses the open attempt's key if the fingerprint matches. */
  keyFor(fingerprint: string): string
  /** The attempt got a definitive server answer: the next confirm must use a fresh key. */
  settle(): void
  /** Alias used by the UI when the customer edits the purchase. */
  reset(): void
  /** Currently open key (for tests/diagnostics). */
  peek(): { key: string; fingerprint: string } | null
}

export function createAttemptStore(factory: KeyFactory = defaultKeyFactory): AttemptStore {
  let open: { key: string; fingerprint: string } | null = null
  return {
    keyFor(fingerprint: string) {
      if (open && open.fingerprint === fingerprint) return open.key
      open = { key: factory(), fingerprint }
      return open.key
    },
    settle() {
      open = null
    },
    reset() {
      open = null
    },
    peek() {
      return open
    },
  }
}

/** Stable fingerprint of the purchase body (key order independent, volatile fields ignored). */
export function fingerprintOf(body: Record<string, unknown>): string {
  const skip = new Set(['expected_price', 'source'])
  const keys = Object.keys(body).filter((k) => !skip.has(k)).sort()
  return keys.map((k) => k + '=' + JSON.stringify(body[k])).join('&')
}
