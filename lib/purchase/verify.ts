import { microservice } from '@/services/ai.ms'

export type VerifyAccountResult =
  | { ok: true; name: string; meterType?: string; canVend?: boolean; status?: string; dueDate?: string }
  | { ok: false; reason: 'not_found' | 'unavailable' | 'invalid' | 'limited'; message: string }

// Lookups are rate limited server side (30/hour, 120/day per user): never verify the same number twice and never retry on 429.
const cache = new Map<string, VerifyAccountResult>()
const inflight = new Map<string, Promise<VerifyAccountResult>>()
let limitedUntil = 0

export function verifyAccount(serviceId: string, billersCode: string, type?: 'prepaid' | 'postpaid'): Promise<VerifyAccountResult> {
  const key = `${serviceId}|${type ?? ''}|${billersCode}`
  const hit = cache.get(key)
  if (hit) return Promise.resolve(hit)
  if (Date.now() < limitedUntil) return Promise.resolve({ ok: false, reason: 'limited', message: 'Too many lookups for now. Please try again later.' })
  const running = inflight.get(key)
  if (running) return running
  const p = doVerify(serviceId, billersCode, type).then((r) => {
    if (r.ok || r.reason === 'not_found') cache.set(key, r)
    if (!r.ok && r.reason === 'limited') limitedUntil = Date.now() + 10 * 60_000
    inflight.delete(key)
    return r
  })
  inflight.set(key, p)
  return p
}

async function doVerify(serviceId: string, billersCode: string, type?: 'prepaid' | 'postpaid'): Promise<VerifyAccountResult> {
  const what = type ? 'meter' : 'smartcard'
  try {
    const res = await microservice.post('/mobile/verify-account/', { service_id: serviceId, billers_code: billersCode, ...(type ? { type } : {}) }, { validateStatus: () => true })
    const routeMissing = res.status === 404 && (typeof res.data === 'string' || (res.data && typeof res.data === 'object' && !('success' in res.data) && !('message' in res.data) && !('error' in res.data)))
    if (routeMissing) return legacyVerify(serviceId, billersCode, type)
    if (res.status === 429) return { ok: false, reason: 'limited', message: 'Too many lookups for now. Please try again later.' }
    if (res.status === 404) return { ok: false, reason: 'not_found', message: `We couldn't find that ${what}. Check the number and try again.` }
    if (res.status >= 500) return { ok: false, reason: 'unavailable', message: `${what === 'meter' ? 'Meter' : 'Smartcard'} verification is temporarily unavailable. Please retry.` }
    if (res.status >= 400) return { ok: false, reason: 'invalid', message: res.data?.message || `Invalid ${what} number.` }
    const d = res.data?.data ?? {}
    if (!d.name) return { ok: false, reason: 'not_found', message: `We couldn't find that ${what}.` }
    return { ok: true, name: String(d.name), meterType: d.meter_type, canVend: d.can_vend, status: d.status, dueDate: d.due_date }
  } catch {
    return { ok: false, reason: 'unavailable', message: 'Verification failed. Check your connection and retry.' }
  }
}

async function legacyVerify(serviceId: string, billersCode: string, type?: string): Promise<VerifyAccountResult> {
  try {
    const res = await microservice.post('/mobile/verify-merchant/', { type: type ?? 'tv', serviceID: serviceId, billersCode }, { validateStatus: () => true })
    const d = res.data?.data
    const name = d?.Customer_Name ?? d?.customer_name
    if (res.status === 200 && name) return { ok: true, name: String(name), canVend: d.WrongBillersCode === true ? false : undefined, status: d.Status, dueDate: d.Due_Date }
    return { ok: false, reason: res.status >= 500 ? 'unavailable' : 'not_found', message: res.data?.message || "We couldn't verify that number." }
  } catch {
    return { ok: false, reason: 'unavailable', message: 'Verification failed. Check your connection and retry.' }
  }
}

export interface Quote { base: number; markup: number; final: number; charge: number }

/** GET /mobile/quote/. `charge` is the admin-set service charge (0 when none: say nothing then). null on any failure. */
export async function getQuote(params: { service: 'electricity'; service_id: string; amount: number }): Promise<Quote | null> {
  try {
    const res = await microservice.get('/mobile/quote/', { params, validateStatus: () => true })
    const d = res.data?.data
    if (res.status !== 200 || !d || typeof d.final !== 'number') return null
    return { base: Number(d.base), markup: Number(d.markup), final: Number(d.final), charge: Number(d.charge) || 0 }
  } catch {
    return null
  }
}
