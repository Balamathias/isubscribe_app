/** Nigerian phone helpers: instant offline validation + network hint from the prefix. Pure. */
export type NetworkId = 'mtn' | 'airtel' | 'glo' | '9mobile'

export function digitsOnly(v: string): string {
  return (v || '').replace(/\D/g, '')
}

/** '+2348012345678' | '2348012345678' | '8012345678' -> '08012345678' (best effort). */
export function toLocalPhone(v: string): string {
  let d = digitsOnly(v)
  if (d.startsWith('234') && d.length >= 13) d = '0' + d.slice(3)
  else if (d.length === 10 && /^[789]/.test(d)) d = '0' + d
  return d
}

export type PhoneState = 'empty' | 'partial' | 'valid' | 'invalid'

export function phoneState(v: string): PhoneState {
  const d = toLocalPhone(v)
  if (!d) return 'empty'
  if (!/^0[789]/.test(d)) return d.length >= 2 ? 'invalid' : 'partial'
  if (d.length < 11) return 'partial'
  return d.length === 11 ? 'valid' : 'invalid'
}

const PREFIXES: Record<NetworkId, string[]> = {
  mtn: ['0803', '0806', '0703', '0706', '0813', '0816', '0810', '0814', '0903', '0906', '0913', '0916', '07025', '07026', '0704'],
  airtel: ['0802', '0808', '0708', '0812', '0701', '0902', '0901', '0904', '0907', '0912'],
  glo: ['0805', '0807', '0705', '0815', '0811', '0905', '0915'],
  '9mobile': ['0809', '0818', '0817', '0909', '0908'],
}

export function networkFromPrefix(v: string): NetworkId | null {
  const d = toLocalPhone(v)
  if (d.length < 4) return null
  for (const net of Object.keys(PREFIXES) as NetworkId[]) {
    if (PREFIXES[net].some((p) => d.startsWith(p))) return net
  }
  return null
}

/** '08012345678' -> '0801 234 5678' */
export function formatPhone(v: string): string {
  const d = toLocalPhone(v)
  if (d.length <= 4) return d
  if (d.length <= 7) return d.slice(0, 4) + ' ' + d.slice(4)
  return d.slice(0, 4) + ' ' + d.slice(4, 7) + ' ' + d.slice(7, 11)
}
