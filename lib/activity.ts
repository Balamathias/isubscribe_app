import type { Ionicons } from '@expo/vector-icons'

type Icon = keyof typeof Ionicons.glyphMap

/** Money in: shown with a plus and in green. Mirrors the web's Activity. */
export const CREDIT_TYPES = new Set(['wallet_fund', 'transfer_received', 'cashback', 'reverse_transaction'])

export const typeMeta = (type?: string | null): { icon: Icon; hue: string; label: string } => {
  switch (type) {
    case 'airtime_topup': return { icon: 'call-outline', hue: '#0ea5e9', label: 'Airtime' }
    case 'data_topup': return { icon: 'wifi-outline', hue: '#7c3aed', label: 'Data' }
    case 'tv_topup': return { icon: 'tv-outline', hue: '#f43f5e', label: 'TV' }
    case 'meter_topup': return { icon: 'bulb-outline', hue: '#f59e0b', label: 'Electricity' }
    case 'education_topup': return { icon: 'school-outline', hue: '#10b981', label: 'Education' }
    case 'wallet_fund': return { icon: 'wallet-outline', hue: '#10b981', label: 'Funding' }
    case 'wallet_fund_failed': return { icon: 'close-circle-outline', hue: '#ef4444', label: 'Funding' }
    case 'debit_funds': return { icon: 'cash-outline', hue: '#64748b', label: 'Debit' }
    case 'cashback': return { icon: 'gift-outline', hue: '#d946ef', label: 'Cashback' }
    case 'reverse_transaction': return { icon: 'refresh-outline', hue: '#10b981', label: 'Reversal' }
    case 'money_transfer': return { icon: 'swap-horizontal-outline', hue: '#6366f1', label: 'Transfer' }
    case 'transfer_sent': return { icon: 'arrow-up-outline', hue: '#6366f1', label: 'Sent' }
    case 'transfer_received': return { icon: 'arrow-down-outline', hue: '#10b981', label: 'Received' }
    default: return { icon: 'help-circle-outline', hue: '#64748b', label: 'Other' }
  }
}

export const statusMeta = (status?: string | null) => {
  switch ((status || '').toLowerCase()) {
    case 'success': return { label: 'Successful', color: '#16a34a' }
    case 'failed': return { label: 'Failed', color: '#dc2626' }
    case 'pending': return { label: 'Pending', color: '#d97706' }
    default: return { label: status || 'Unknown', color: '#64748b' }
  }
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

export const dayLabel = (iso: string): string => {
  const d = new Date(iso), now = new Date()
  const y = new Date(now); y.setDate(now.getDate() - 1)
  if (sameDay(d, now)) return 'Today'
  if (sameDay(d, y)) return 'Yesterday'
  return d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' })
}

export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()

export function groupByDay<T extends { created_at: string }>(rows: T[]): { title: string; data: T[] }[] {
  const out: { title: string; data: T[] }[] = []
  for (const r of rows) {
    const title = dayLabel(r.created_at)
    const last = out[out.length - 1]
    if (last && last.title === title) last.data.push(r)
    else out.push({ title, data: [r] })
  }
  return out
}

export const TYPE_FILTERS: [string, string][] = [['', 'All'], ['airtime_topup', 'Airtime'], ['data_topup', 'Data'], ['meter_topup', 'Electricity'], ['tv_topup', 'TV'], ['education_topup', 'Education'], ['wallet_fund', 'Funding'], ['money_transfer', 'Transfers'], ['cashback', 'Cashback']]
export const STATUS_FILTERS: [string, string][] = [['', 'Any status'], ['success', 'Successful'], ['pending', 'Pending'], ['failed', 'Failed']]
export const RANGE_FILTERS: [string, string][] = [['', 'All time'], ['7', 'Last 7 days'], ['30', 'Last 30 days']]
