/**
 * CrosshairLegend — a floating legend that lists active indicators and their
 * parameters, positioned in the top-left corner of the chart.
 *
 * It subscribes to klinecharts' onCrosshairChange action so the legend
 * data stays in sync with the crosshair position.  The div is marked
 * pointer-events: none so it never blocks mouse interactions with the chart
 * canvas underneath.
 *
 * P2-S5a — crosshair legend feature.
 */

import { useEffect, useRef, useState } from 'react'
import type { Chart, Indicator } from 'klinecharts'

// ── props ──────────────────────────────────────────────────────────────

interface Props {
  /** The klinecharts Chart instance (null until the chart mounts). */
  chart: Chart | null
}

// ── helpers ────────────────────────────────────────────────────────────

/**
 * Build a short human-readable description of one indicator, e.g.
 * "MA(5, 10, 30, 60)" or "BOLL(20, 2)".
 */
function indicatorLabel(ind: Indicator): string {
  const params = ind.calcParams as number[]
  const shortName = ind.shortName || ind.name
  if (!params || params.length === 0) return shortName
  return `${shortName}(${params.join(', ')})`
}

// ── component ──────────────────────────────────────────────────────────

export default function CrosshairLegend({ chart }: Props) {
  /** Snapshot of active indicators shown in the legend. */
  const [indicators, setIndicators] = useState<Indicator[]>([])

  /** Track whether the chart has been subscribed. */
  const subscribedRef = useRef(false)

  useEffect(() => {
    if (!chart) return

    // Subscribe to crosshair changes — the legend updates whenever the
    // crosshair moves, keeping the data in the view in sync.
    const onCrosshairChange = (): void => {
      const active = chart.getIndicators()
      setIndicators(active)
    }

    if (!subscribedRef.current) {
      chart.subscribeAction('onCrosshairChange', onCrosshairChange)
      subscribedRef.current = true
    }

    return () => {
      chart.unsubscribeAction('onCrosshairChange', onCrosshairChange)
      subscribedRef.current = false
    }
  }, [chart])

  // Render nothing if there are no active indicators.
  if (indicators.length === 0) return null

  return (
    <div className="crosshair-legend">
      {indicators.map((ind) => (
        <div key={ind.id} className="crosshair-legend-item">
          {indicatorLabel(ind)}
        </div>
      ))}
    </div>
  )
}
