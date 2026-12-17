/**
 * Cable TV catalog + smartcard verification adapters. Defensive about the response shape:
 *  - legacy GET /mobile/list-tv/ : { dstv: Row[], gotv: Row[], startimes: Row[], showmax?: Row[] }
 *    Row = { id, name, provider, variation_code, amount, cashback, fixed_price }
 *  - live catalog (possible future shape): rows may carry plan_code/plan_id/price instead.
 * Both are mapped into Bouquet. Pure.
 */
export type TvProviderId = 'dstv' | 'gotv' | 'startimes'
export const TV_PROVIDERS: { id: TvProviderId; name: string; accent: string }[] = [
  { id: 'dstv', name: 'DStv', accent: '#0a6cff' },
  { id: 'gotv', name: 'GOtv', accent: '#00a651' },
  { id: 'startimes', name: 'StarTimes', accent: '#f97316' },
]

export interface Bouquet {
  id: string
  planCode: string
  name: string
  price: number
  provider: TvProviderId
  cashback?: number
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? Number(v.replace(/[^0-9.]/g, '')) : (v as number)
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}

export function normalizeBouquets(data: any, provider: TvProviderId): Bouquet[] {
  const rows: any[] = Array.isArray(data?.[provider]) ? data[provider] : []
  const out: Bouquet[] = []
  rows.forEach((r) => {
    if (!r || r.is_active === false || r.is_hidden === true) return
    const planCode = r.plan_code ?? r.plan_id ?? r.variation_code ?? r.value
    const price = num(r.price ?? r.amount)
    if (!planCode || !price || price <= 0) return
    out.push({ id: String(r.id ?? planCode), planCode: String(planCode), name: String(r.name ?? planCode), price, provider, cashback: num(r.cashback) })
  })
  return out.sort((a, b) => a.price - b.price)
}

export interface SmartcardCustomer {
  name: string
  status?: string
  due?: string
  currentBouquet?: string
}

/** Verification responses from both back ends: VTpass-style Customer_Name or GSUBZ-style customer_name. */
export function parseSmartcard(data: any): SmartcardCustomer | null {
  if (!data || typeof data !== 'object') return null
  const name = data.Customer_Name ?? data.customer_name ?? data.CustomerName ?? data.name ?? data.customerName
  if (!name || typeof name !== 'string' || !name.trim()) return null
  return {
    name: name.trim(),
    status: data.Status ?? data.status ?? undefined,
    due: data.Due_Date ?? data.due_date ?? undefined,
    currentBouquet: data.Current_Bouquet ?? data.current_bouquet ?? undefined,
  }
}

export function validSmartcard(v: string): boolean {
  return /^\d{10,12}$/.test((v || '').replace(/\s/g, ''))
}
