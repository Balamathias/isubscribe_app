import { supabase } from '@/lib/supabase'
import { microservice } from '@/services/ai.ms'
import { classifyPurchase, type Outcome, type RawPurchaseResult } from './outcome'

export { classifyPurchase }
export type { Outcome }

export const purchaseEndpointFor = (channel: string) => (channel === 'electricity' ? '/mobile/gsub-electricity/' : channel === 'transfer' ? '/mobile/transfer/initiate/' : '/mobile/process-transactions/')

/**
 * POSTs a purchase and returns the raw HTTP result WITHOUT throwing, so the sheet can map 402/409/503 and keep the
 * Idempotency-Key lifecycle correct (same key for retries of an unknown outcome, fresh key after a definitive answer).
 * A 401 refreshes the session once and re-sends with the SAME key.
 */
export async function submitPurchase(body: Record<string, any>, idempotencyKey: string, endpoint?: string): Promise<RawPurchaseResult> {
  const send = async () => {
    const res = await microservice.post(endpoint ?? purchaseEndpointFor(String(body.channel)), { ...body, source: 'mobile' }, {
      headers: { 'Idempotency-Key': idempotencyKey },
      timeout: 60_000,
      validateStatus: () => true,
    })
    return { status: res.status, body: res.data } as RawPurchaseResult
  }
  try {
    let r = await send()
    if (r.status === 401) {
      const { data } = await supabase.auth.refreshSession()
      if (data.session) r = await send()
    }
    return r
  } catch (error: any) {
    return { networkError: true, status: error?.response?.status, body: error?.response?.data }
  }
}

export async function fetchTransaction(id: string | number): Promise<{ status?: string; row?: any; failed: boolean }> {
  try {
    const res = await microservice.get(`/mobile/transactions/${id}/`, { validateStatus: () => true })
    if (res.status >= 400) return { failed: true }
    const row = res.data?.data ?? res.data
    return { status: row?.status, row, failed: false }
  } catch {
    return { failed: true }
  }
}
