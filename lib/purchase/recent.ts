import type { NormalizedPlan } from './plans'

/** The bits of a past data purchase that can identify today's plan. Pure, no React. */
export interface RecentLike {
  network: string
  plan_name: string
  plan_id: string | number
  category?: string
  meta_data?: Record<string, any> | null
}

const squash = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * Find the live plan a past purchase refers to. Old purchases carry a legacy database id that no longer exists in the
 * live GSUBZ catalog, so try, in order: the live id (service + code), the stored id, then size + validity on the same
 * network. Returns undefined when GSUBZ no longer sells it (the caller says so instead of doing nothing).
 */
export function findRecentPlan(plans: NormalizedPlan[], r: RecentLike): NormalizedPlan | undefined {
  const m = r.meta_data ?? {}
  const code = m.plan_code ?? m.value
  if (m.service_id && code != null) {
    const hit = plans.find((p) => p.id === `${m.service_id}:${code}`)
    if (hit) return hit
  }
  const byId = plans.find((p) => String(p.rawId) === String(r.plan_id) && (!r.category || p.category.toLowerCase() === r.category.toLowerCase()))
  if (byId) return byId

  const qty = squash(m.quantity)
  const dur = squash(m.duration)
  if (qty) {
    const sized = plans.filter((p) => squash(p.quantity) === qty && (!dur || squash(p.duration) === dur))
    if (sized.length) return [...sized].sort((a, b) => a.price - b.price)[0]
  }
  const wanted = squash(r.plan_name)
  return wanted ? plans.find((p) => squash(`${p.quantity}${p.duration}`) === wanted || squash(`${p.quantity}-${p.duration}`) === wanted) : undefined
}
