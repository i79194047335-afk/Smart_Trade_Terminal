/**
 * IndicatorPicker — a dropdown panel that lets the user toggle klinecharts
 * built-in indicators on and off, and configure their parameters (P2-S3).
 *
 * Clicking an inactive indicator calls chart.createIndicator(name), which
 * adds it to the chart (overlay on the main pane for MA/EMA/BOLL, a new
 * sub-pane for MACD/KDJ/VOL/OBV).  Clicking an active indicator calls
 * chart.removeIndicator({ name }), which removes all instances of it.
 *
 * Each active indicator gets a small gear (⚙) button. Clicking it opens
 * an IndicatorSettings form where the user edits that indicator's
 * calcParams (periods, etc.). The gear click is stopped from bubbling so
 * it does NOT toggle the indicator off.
 *
 * The component reads the currently-active indicators from the chart on
 * mount and after every add/remove to keep the toggle state in sync.
 */

import { useState } from 'react'
import type { Chart } from 'klinecharts'
import { INDICATORS, type IndicatorMeta } from '../chart/indicators'
import IndicatorSettings from './IndicatorSettings'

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

  // Which indicator's settings panel is currently open (null = none).
  const [settingsFor, setSettingsFor] = useState<string | null>(null)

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
      // If the settings panel was open for this indicator, close it.
      setSettingsFor((prev) => (prev === meta.name ? null : prev))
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

  /** Open settings for an active indicator; stop propagation so the toggle
   *  isn't triggered. */
  const openSettings = (e: React.MouseEvent, name: string): void => {
    e.stopPropagation()
    setSettingsFor(name)
  }

  const closeSettings = (): void => setSettingsFor(null)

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
        <div className="indicator-dropdown" onClick={(e) => e.stopPropagation()}>
          <div className="indicator-group">
            <div className="indicator-group-label">Overlay (on candles)</div>
            {overlayIndicators.map((ind) => {
              const isActive = activeNames.has(ind.name)
              return (
                <div key={ind.name}>
                  <button
                    className={`indicator-item${isActive ? ' active' : ''}`}
                    onClick={() => toggle(ind)}
                    type="button"
                  >
                    {ind.label}
                    {isActive && (
                      <span
                        className="indicator-gear"
                        onClick={(e) => openSettings(e, ind.name)}
                        title="Configure parameters"
                      >
                        ⚙
                      </span>
                    )}
                  </button>
                  {/* Inline settings form below this indicator */}
                  {settingsFor === ind.name && chart && (
                    <IndicatorSettings
                      chart={chart}
                      name={ind.name}
                      paramLabels={ind.paramLabels}
                      variableLength={ind.variableLength}
                      defaultParams={ind.defaultParams}
                      onClose={closeSettings}
                    />
                  )}
                </div>
              )
            })}
          </div>
          <div className="indicator-group">
            <div className="indicator-group-label">Sub-pane (below chart)</div>
            {subPaneIndicators.map((ind) => {
              const isActive = activeNames.has(ind.name)
              return (
                <div key={ind.name}>
                  <button
                    className={`indicator-item${isActive ? ' active' : ''}`}
                    onClick={() => toggle(ind)}
                    type="button"
                  >
                    {ind.label}
                    {isActive && (
                      <span
                        className="indicator-gear"
                        onClick={(e) => openSettings(e, ind.name)}
                        title="Configure parameters"
                      >
                        ⚙
                      </span>
                    )}
                  </button>
                  {/* Inline settings form below this indicator */}
                  {settingsFor === ind.name && chart && (
                    <IndicatorSettings
                      chart={chart}
                      name={ind.name}
                      paramLabels={ind.paramLabels}
                      variableLength={ind.variableLength}
                      defaultParams={ind.defaultParams}
                      onClose={closeSettings}
                    />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
