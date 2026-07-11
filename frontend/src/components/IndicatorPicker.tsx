/**
 * IndicatorPicker — a dropdown panel that lets the user toggle klinecharts
 * built-in indicators on and off.
 *
 * Clicking an inactive indicator calls chart.createIndicator(name), which
 * adds it to the chart (overlay on the main pane for MA/EMA/BOLL, a new
 * sub-pane for MACD/KDJ/VOL/OBV).  Clicking an active indicator calls
 * chart.removeIndicator({ name }), which removes all instances of it.
 *
 * The component reads the currently-active indicators from the chart on
 * mount and after every add/remove to keep the toggle state in sync.
 */

import { useState } from 'react'
import type { Chart } from 'klinecharts'

// ── indicator metadata ────────────────────────────────────────────────

/** Describes one indicator we can toggle. */
interface IndicatorMeta {
  /** The name klinecharts uses internally (e.g. 'MA', 'MACD'). */
  name: string
  /** Human-readable label for the button. */
  label: string
  /** Where the indicator renders: on the candles or in a sub-pane. */
  group: 'overlay' | 'sub-pane'
}

/** The seven indicators shipped in P2-S1. */
const INDICATORS: IndicatorMeta[] = [
  { name: 'MA',   label: 'MA (Moving Average)',   group: 'overlay' },
  { name: 'EMA',  label: 'EMA (Exp. Moving Avg)', group: 'overlay' },
  { name: 'BOLL', label: 'Bollinger Bands',        group: 'overlay' },
  { name: 'MACD', label: 'MACD',                   group: 'sub-pane' },
  { name: 'KDJ',  label: 'Stochastic (KDJ)',       group: 'sub-pane' },
  { name: 'VOL',  label: 'Volume',                  group: 'sub-pane' },
  { name: 'OBV',  label: 'OBV (On Balance Vol.)',   group: 'sub-pane' },
]

// ── props ──────────────────────────────────────────────────────────────

interface Props {
  /** The klinecharts Chart instance (null before the chart mounts). */
  chart: Chart | null
}

// ── component ──────────────────────────────────────────────────────────

export default function IndicatorPicker({ chart }: Props) {
  // Whether the dropdown is currently open.
  const [open, setOpen] = useState(false)

  // A dummy state we bump after every add/remove so the component re-renders
  // and re-reads the active indicator list from the chart.
  const [, forceUpdate] = useState(0)

  // Derive the set of active indicator names from the chart on every render.
  // This avoids calling setState inside useEffect (which triggers the
  // react-hooks/set-state-in-effect lint rule in React 19).
  const activeNames: Set<string> = chart
    ? new Set(chart.getIndicators().map((ind) => ind.name))
    : new Set()

  /** Toggle an indicator: add if inactive, remove if active. */
  const toggle = (meta: IndicatorMeta): void => {
    if (!chart) return
    if (activeNames.has(meta.name)) {
      chart.removeIndicator({ name: meta.name })
    } else {
      if (meta.group === 'overlay') {
        chart.createIndicator(meta.name, { pane: { id: 'candle_pane' } })
      } else {
        chart.createIndicator(meta.name)
      }
    }
    // Force a re-render so activeNames is recomputed from the chart.
    forceUpdate((n) => n + 1)
  }

  const overlayIndicators = INDICATORS.filter((i) => i.group === 'overlay')
  const subPaneIndicators = INDICATORS.filter((i) => i.group === 'sub-pane')

  return (
    <div className="indicator-picker">
      {/* Toggle button */}
      <button
        className={`indicator-toggle-btn${open ? ' active' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        type="button"
        disabled={!chart}
      >
        Indicators
      </button>

      {/* Dropdown list */}
      {open && (
        <div className="indicator-dropdown">
          <div className="indicator-group">
            <div className="indicator-group-label">Overlay (on candles)</div>
            {overlayIndicators.map((ind) => (
              <button
                key={ind.name}
                className={`indicator-item${activeNames.has(ind.name) ? ' active' : ''}`}
                onClick={() => toggle(ind)}
                type="button"
              >
                {ind.label}
              </button>
            ))}
          </div>
          <div className="indicator-group">
            <div className="indicator-group-label">Sub-pane (below chart)</div>
            {subPaneIndicators.map((ind) => (
              <button
                key={ind.name}
                className={`indicator-item${activeNames.has(ind.name) ? ' active' : ''}`}
                onClick={() => toggle(ind)}
                type="button"
              >
                {ind.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
