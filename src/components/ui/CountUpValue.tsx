import {useLayoutEffect, useRef} from 'react'

type Props = {
  value: number
  prefix?: string
  suffix?: string
  decimals?: number
  duration?: number
  className?: string
  /** Rendered as-is on the server / before hydration. */
  staticValue?: string
}

export function formatMetric(
  value: number,
  prefix = '',
  suffix = '',
  decimals = 0,
): string {
  // en-IN grouping gives 1,18,000 rather than 118,000 — correct for INR.
  return `${prefix}${value.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}${suffix}`
}

/**
 * Animated metric.
 *
 * This used to lazy-import `react-countup` behind a shim that walked its CJS
 * export shape, because the default export resolved to a namespace object under
 * Vite's interop and crashed the hero ("Element type is invalid"). That is a lot
 * of dependency, a chunk, and a failure mode for a 40-line tween — so it now
 * writes to the node directly with one rAF loop and no re-renders.
 *
 * Two behaviours worth keeping:
 *  - `useLayoutEffect` so the first frame is never a flash of the final value.
 *  - The previous rendered number is the animation's origin, so switching
 *    INR→USD tweens between the two prices instead of restarting from zero.
 */
export function CountUpValue({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  duration = 0.6,
  className,
  staticValue,
}: Props) {
  const ref = useRef<HTMLSpanElement | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    const final = formatMetric(value, prefix, suffix, decimals)
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // First mount has no recorded value: animate up from zero. Subsequent
    // renders (the INR→USD toggle) animate from whatever is on screen.
    const recorded = Number(el.dataset.value)
    const previous = Number.isFinite(recorded) ? recorded : 0
    el.dataset.value = String(value)

    if (reduce || duration <= 0 || previous === value) {
      el.textContent = final
      return
    }

    const start = performance.now()
    const from = previous
    let raf = 0

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (duration * 1000))
      const eased = 1 - Math.pow(1 - t, 3)
      el.textContent = formatMetric(from + (value - from) * eased, prefix, suffix, decimals)
      if (t < 1) raf = requestAnimationFrame(tick)
      else el.textContent = final
    }

    // First paint of this node starts at zero (there is no previous value yet).
    el.textContent = formatMetric(0, prefix, suffix, decimals)
    el.dataset.value = '0'
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      el.dataset.value = String(value)
      el.textContent = final
    }
  }, [value, prefix, suffix, decimals, duration])

  // `data-value` is rendered, not written by the effect.
  //
  // It is the animation's origin, and setting it imperatively meant the attribute
  // existed in a prerendered document and not in the tree hydration expects, so
  // React reported "Extra attributes from the server" on every price. Rendering
  // it makes both sides identical and leaves the effect to do only what its name
  // says: animate the number.
  return (
    <span ref={ref} className={className} data-value={value}>
      {staticValue ?? formatMetric(value, prefix, suffix, decimals)}
    </span>
  )
}
