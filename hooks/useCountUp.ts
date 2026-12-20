import { useEffect, useRef, useState } from 'react'

/** Eases a displayed number toward `target` (the balance ticks up instead of jumping). Skips the animation for the first value. */
export function useCountUp(target: number, ready = true, duration = 700) {
  const [value, setValue] = useState(target)
  const from = useRef(target)
  const first = useRef(true)
  useEffect(() => {
    if (!ready) return
    if (first.current) { first.current = false; from.current = target; setValue(target); return }
    const start = Date.now(), a = from.current, b = target
    let raf = 0
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration)
      const e = 1 - Math.pow(1 - p, 3)
      const v = a + (b - a) * e
      from.current = v
      setValue(v)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ready, duration])
  return value
}
