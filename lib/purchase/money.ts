/** Whole naira unless the value has kobo. */
export function formatNaira(n: number | string | null | undefined): string {
  const v = Number(n)
  if (!Number.isFinite(v)) return '₦0'
  const whole = Math.abs(v - Math.round(v)) < 0.005
  return '₦' + v.toLocaleString('en-NG', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 })
}
