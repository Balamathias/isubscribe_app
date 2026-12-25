/**
 * Data plan list normalisation. Works for the legacy {Super,Best,Regular} (three tables) and the live
 * catalog (everything in `Best`, id like "mtn_sme:179", Super/Regular empty). Pure.
 */
export interface RawPlan {
  id: string | number
  network?: string | null
  service_id?: string | null
  quantity?: string | null
  duration?: string | null
  name?: string | null
  price: number | string
  data_bonus?: string | null
  data_bonus_price?: string | null
  is_active?: boolean | null
  is_hidden?: boolean | null
  [k: string]: any
}

export type CategoryKey = 'Best' | 'Super' | 'Regular'
export interface NormalizedPlan {
  id: string
  rawId: string | number
  category: CategoryKey
  network: string
  group: string // 'SME' | 'Gifting' | 'CG' | 'Direct' | 'All'
  quantity: string
  duration: string
  price: number
  sizeMb: number
  validityDays: number
  bonus?: string | null
}

export const CATEGORY_LABEL: Record<CategoryKey, string> = { Best: 'Best value', Super: 'Super', Regular: 'Regular' }

export function networkKey(id: string): string {
  return id === '9mobile' ? 'etisalat' : id
}

/** "1.5GB" -> 1536, "500MB" -> 500, "2 GB" -> 2048, else 0. */
export function parseSizeMb(q?: string | null): number {
  const m = String(q ?? '').replace(/,/g, '').match(/([\d.]+)\s*(TB|GB|MB|KB)?/i)
  if (!m) return 0
  const n = parseFloat(m[1])
  if (!Number.isFinite(n)) return 0
  const unit = (m[2] || 'MB').toUpperCase()
  return Math.round(unit === 'TB' ? n * 1024 * 1024 : unit === 'GB' ? n * 1024 : unit === 'KB' ? n / 1024 : n)
}

/** "30 Days"/"1 month"/"7days"/"Weekly"/"Daily"/"N/A" -> days (0 unknown). */
export function parseValidityDays(d?: string | null): number {
  const s = String(d ?? '').toLowerCase()
  if (!s || s === 'n/a') return 0
  const m = s.match(/(\d+)\s*(day|week|month|year|hr|hour)/)
  if (m) {
    const n = parseInt(m[1], 10)
    const u = m[2]
    return u.startsWith('day') ? n : u.startsWith('week') ? n * 7 : u.startsWith('month') ? n * 30 : u.startsWith('year') ? n * 365 : 1
  }
  if (/daily|day/.test(s)) return 1
  if (/week/.test(s)) return 7
  if (/month/.test(s)) return 30
  if (/year/.test(s)) return 365
  return 0
}

export function groupOf(plan: RawPlan, network: string): string {
  const sid = String(plan.service_id ?? '').toLowerCase()
  if (sid) {
    const rest = sid.replace(new RegExp('^' + network + '[_-]?'), '').replace(/^etisalat[_-]?/, '')
    if (rest.includes('sme')) return 'SME'
    if (rest.includes('gift')) return 'Gifting'
    if (rest.includes('cg') || rest.includes('corporate')) return 'CG'
    if (rest) return rest.toUpperCase()
  }
  const name = String(plan.name ?? '').toLowerCase()
  if (name.includes('sme')) return 'SME'
  if (name.includes('gift')) return 'Gifting'
  if (/\bcg\b|corporate/.test(name)) return 'CG'
  return 'All'
}

export const VALIDITY_BUCKETS = [
  { id: 'all', label: 'Any validity', test: (_d: number) => true },
  { id: 'daily', label: 'Daily', test: (d: number) => d > 0 && d <= 2 },
  { id: 'weekly', label: 'Weekly', test: (d: number) => d > 2 && d <= 14 },
  { id: 'monthly', label: 'Monthly', test: (d: number) => d > 14 && d <= 45 },
  { id: 'long', label: 'Long', test: (d: number) => d > 45 },
] as const

export interface DataPlanLists {
  Super?: RawPlan[] | null
  Best?: RawPlan[] | null
  Regular?: RawPlan[] | null
}

export function normalizeDataPlans(lists: DataPlanLists | null | undefined, networkId: string): Record<CategoryKey, NormalizedPlan[]> {
  const net = networkKey(networkId)
  const out: Record<CategoryKey, NormalizedPlan[]> = { Best: [], Super: [], Regular: [] }
  if (!lists) return out
  ;(['Best', 'Super', 'Regular'] as CategoryKey[]).forEach((cat) => {
    const rows = Array.isArray(lists[cat]) ? (lists[cat] as RawPlan[]) : []
    out[cat] = rows
      .filter((p) => p && p.network === net && p.is_active !== false && p.is_hidden !== true)
      .map((p) => {
        const quantity = String(p.quantity ?? p.name ?? '')
        const duration = String(p.duration ?? '')
        return {
          id: String(p.id),
          rawId: p.id,
          category: cat,
          network: net,
          group: groupOf(p, net),
          quantity,
          duration: duration === 'N/A' ? '' : duration,
          price: Number(p.price) || 0,
          sizeMb: parseSizeMb(quantity),
          validityDays: parseValidityDays(duration),
          bonus: p.data_bonus ?? null,
        }
      })
      .filter((p) => p.price > 0)
      .sort((a, b) => a.price - b.price || a.sizeMb - b.sizeMb)
  })
  return out
}

/** Categories that have at least one plan for this network, in display order. */
export function nonEmptyCategories(norm: Record<CategoryKey, NormalizedPlan[]>): CategoryKey[] {
  return (['Best', 'Super', 'Regular'] as CategoryKey[]).filter((c) => norm[c].length > 0)
}

export function groupsOf(plans: NormalizedPlan[]): string[] {
  const seen: string[] = []
  plans.forEach((p) => {
    if (!seen.includes(p.group)) seen.push(p.group)
  })
  const order = ['SME', 'Gifting', 'CG']
  return seen.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
}

export function filterPlans(plans: NormalizedPlan[], f: { group?: string; validity?: string; q?: string }): NormalizedPlan[] {
  const bucket = VALIDITY_BUCKETS.find((b) => b.id === (f.validity || 'all')) ?? VALIDITY_BUCKETS[0]
  const q = (f.q || '').trim().toLowerCase().replace(/\s+/g, '')
  return plans.filter((p) => {
    if (f.group && f.group !== 'all' && p.group !== f.group) return false
    if (!bucket.test(p.validityDays) && !(p.validityDays === 0 && bucket.id === 'all')) return false
    if (q) {
      const hay = (p.quantity + p.duration + p.price).toLowerCase().replace(/\s+/g, '')
      if (!hay.includes(q)) return false
    }
    return true
  })
}
