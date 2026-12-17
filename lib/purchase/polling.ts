/** Decisions for polling a pending transaction until it is final. Pure. */
export type TxStatus = 'success' | 'failed' | 'pending' | 'unknown'

export function normalizeStatus(s: unknown): TxStatus {
  const v = typeof s === 'string' ? s.toLowerCase() : ''
  if (v === 'success' || v === 'successful' || v === 'completed' || v === 'delivered') return 'success'
  if (v === 'failed' || v === 'error' || v === 'reversed' || v === 'refunded') return 'failed'
  if (v === 'pending' || v === 'processing' || v === 'initiated') return 'pending'
  return 'unknown'
}

export interface PollDecision {
  action: 'continue' | 'success' | 'failed' | 'timeout'
  /** ms to wait before the next poll (only for 'continue'). */
  delay: number
}

/** 2s for the first 10s, 4s until 60s, then 8s; give up (calmly) after maxMs. */
export function pollDelay(elapsedMs: number): number {
  if (elapsedMs < 10_000) return 2_000
  if (elapsedMs < 60_000) return 4_000
  return 8_000
}

export function decidePoll(input: { status: unknown; elapsedMs: number; fetchFailed?: boolean; maxMs?: number }): PollDecision {
  const max = input.maxMs ?? 5 * 60_000
  const s = normalizeStatus(input.status)
  if (!input.fetchFailed) {
    if (s === 'success') return { action: 'success', delay: 0 }
    if (s === 'failed') return { action: 'failed', delay: 0 }
  }
  if (input.elapsedMs >= max) return { action: 'timeout', delay: 0 }
  return { action: 'continue', delay: pollDelay(input.elapsedMs) }
}
