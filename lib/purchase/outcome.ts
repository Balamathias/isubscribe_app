/**
 * Maps a raw purchase HTTP result to what the UI should do. Pure, handles BOTH the legacy contract
 * (400 + message, 200 + history row) and the new one (409 PRICE_CHANGED / PLAN_UNAVAILABLE,
 * 402 INSUFFICIENT_BALANCE, 503, 200 + data.status === 'pending').
 */
export type OutcomeKind =
  | 'success'
  | 'pending'
  | 'failed'
  | 'price_changed'
  | 'plan_unavailable'
  | 'insufficient_balance'
  | 'unavailable'
  | 'rate_limited'
  | 'auth'
  | 'network'

export interface RawPurchaseResult {
  /** HTTP status, undefined when the request never got a response. */
  status?: number
  /** Parsed response envelope {success,message,data,error}. */
  body?: any
  /** Transport error (timeout, offline). */
  networkError?: boolean
}

export interface Outcome {
  kind: OutcomeKind
  message: string
  /** PRICE_CHANGED: the price the server will charge. */
  newPrice?: number
  /** The history row when the server returned one. */
  row?: any
  code?: string
  /** True when the SAME Idempotency-Key must be used if the customer retries. */
  keepKey: boolean
  /** Customer can press retry. */
  retryable: boolean
}

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object'

export function errorCode(body: any): string | undefined {
  const e = body?.error
  if (isObj(e)) {
    if (typeof e.code === 'string') return e.code
    if (isObj(e.detail) && typeof e.detail.code === 'string') return e.detail.code
  }
  if (typeof body?.code === 'string') return body.code
  return undefined
}

export function messageOf(body: any, fallback: string): string {
  const m = body?.message
  if (typeof m === 'string' && m.trim()) return m
  const d = body?.error?.detail
  if (typeof d === 'string' && d.trim()) return d
  if (typeof body?.error === 'string' && body.error.trim()) return body.error
  return fallback
}

export function toNumber(v: unknown): number | undefined {
  const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : (v as number)
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}

export function classifyPurchase(raw: RawPurchaseResult): Outcome {
  const { status, body } = raw
  const code = errorCode(body)

  if (raw.networkError || status === undefined) {
    return {
      kind: 'network',
      message: "We couldn't reach the network. Your wallet is only charged once; check your connection and retry.",
      keepKey: true,
      retryable: true,
    }
  }

  if (status === 401 || status === 403) {
    return { kind: 'auth', message: 'Your session has expired. Please sign in again.', keepKey: false, retryable: false, code }
  }

  if (status === 409 && (code === 'PRICE_CHANGED' || body?.data?.new_price !== undefined)) {
    const newPrice = toNumber(body?.data?.new_price)
    return {
      kind: 'price_changed',
      message: messageOf(body, 'The price of this item has changed.'),
      newPrice,
      code: 'PRICE_CHANGED',
      keepKey: false,
      retryable: newPrice !== undefined,
    }
  }

  if (status === 409 && (code === 'PLAN_UNAVAILABLE' || /no longer available/i.test(messageOf(body, '')))) {
    return { kind: 'plan_unavailable', message: 'This plan is no longer available. Please choose another.', code: 'PLAN_UNAVAILABLE', keepKey: false, retryable: false }
  }

  if (status === 402 || code === 'INSUFFICIENT_BALANCE') {
    return { kind: 'insufficient_balance', message: messageOf(body, 'Your wallet balance is too low for this purchase.'), code: 'INSUFFICIENT_BALANCE', keepKey: false, retryable: false }
  }

  if (status === 429) {
    return { kind: 'rate_limited', message: 'Too many attempts. Please wait a moment and try again.', keepKey: true, retryable: true, code }
  }

  if (status === 503) {
    return {
      kind: 'unavailable',
      message: 'This service is temporarily unavailable. You have not been charged. Please try again shortly.',
      code,
      keepKey: true,
      retryable: true,
    }
  }

  if (status >= 500) {
    // The server may have processed it: keep the key so a retry cannot double charge.
    return { kind: 'network', message: 'Something went wrong on our side. Retrying is safe: you will not be charged twice.', keepKey: true, retryable: true, code }
  }

  const row = isObj(body?.data) ? body.data : undefined
  const rowStatus = typeof row?.status === 'string' ? row.status.toLowerCase() : undefined

  if (status >= 200 && status < 300) {
    if (rowStatus === 'pending' || rowStatus === 'processing') {
      return { kind: 'pending', message: messageOf(body, 'Your purchase is being confirmed with the network.'), row, keepKey: true, retryable: false }
    }
    if (rowStatus === 'failed' || rowStatus === 'error' || body?.success === false) {
      return { kind: 'failed', message: messageOf(body, 'The purchase failed.'), row, keepKey: false, retryable: true, code }
    }
    return { kind: 'success', message: messageOf(body, 'Purchase successful.'), row, keepKey: false, retryable: false }
  }

  // Remaining 4xx: legacy "400 + message" failure (data may carry a pending row).
  if (rowStatus === 'pending') {
    return { kind: 'pending', message: messageOf(body, 'Your purchase is being confirmed with the network.'), row, keepKey: true, retryable: false }
  }
  return { kind: 'failed', message: messageOf(body, 'The purchase could not be completed.'), row, code, keepKey: false, retryable: status !== 400 || !/invalid|required|must/i.test(messageOf(body, '')) }
}

/** Customer-facing explanation line for failures: always reassure about money. */
export function refundNote(kind: OutcomeKind): string {
  switch (kind) {
    case 'failed':
      return 'If you were charged, the amount is refunded to your wallet automatically.'
    case 'unavailable':
    case 'plan_unavailable':
    case 'insufficient_balance':
    case 'price_changed':
      return 'You have not been charged.'
    case 'network':
      return 'If the first attempt went through you will not be charged twice.'
    default:
      return ''
  }
}
