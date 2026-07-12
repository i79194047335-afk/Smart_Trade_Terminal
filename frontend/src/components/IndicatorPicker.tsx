/**
 * IndicatorPicker — a dropdown panel that lets the user manage klinecharts
 * built-in indicators (add, configure, remove).
 *
 * ## P2-S6: multiple-instance support
 *
 * klinecharts v10 already supports multiple instances of one indicator type
 * — createIndicator returns a unique id, and getIndicators/removeIndicator/
 * overrideIndicator all accept { id } filters.  This component now tracks
 * each instance by its unique id instead of grouping only by name.
 *
 * **UI model:**
 * - Each indicator type shows a row with a [+] button.  Clicking it *adds*
 *   a new instance (with default params).
 * - Active instances are listed below the type name with their calcParams,
 *   a gear (⚙) button for settings, and an × button to remove.
 * - There is no global "toggle" — you always add a new instance; removing
 *   is per-instance.
 *
 * ## Reference levels (P2-S5c)
 *
 * Oscillator indicators (MACD, KDJ) get reference-level priceLine overlays
 * drawn on their sub-pane.  Overlay IDs are tracked per indicator instance
 * and cleaned up when the instance is removed.
 */

import { useState, useCallback, useEffect } from 'react'
import type { Chart, Indicator } from 'klinecharts'
import { INDICATORS, type IndicatorMeta } from '../chart/indicators'
import IndicatorSettings from './IndicatorSettings'

// ── reference levels (P2-S5c) ───────────────────────────────────────────

/** Reference levels to draw on oscillator panes. */
const REFERENCE_LEVELS: Record<string, number[]> = {
  KDJ: [0, 20, 50, 80, 100],
  MACD: [0],
}

/**
 * Track reference-level overlay IDs keyed by indicator instance id.
 * Lives outside React state — overlays are chart side effects.
 */
const referenceOverlayIds = new Map<string, string[]>()

/** Add reference-level priceLine overlays for an oscillator instance. */
function addReferenceLevels(chart: Chart, instanceId: string, indicatorName: string): void {
  const levels = REFERENCE_LEVELS[indicatorName]
  if (!levels || levels.length === 0) return

  const indicators = chart.getIndicators({ id: instanceId })
  const paneId = indicators[0]?.paneId
  if (!paneId) return

  const now = Math.floor(Date.now() / 1000)
  const ids: string[] = []

  for (const level of levels) {
    const id = chart.createOverlay({
      name: 'priceLine',
      paneId,
      lock: true,
      points: [{ timestamp: now, value: level }],
      styles: {
        line: {
          color: level === 50 ? '#808098' : '#3a3a5c',
          size: level === 50 ? 2 : 1,
          style: level === 50 ? 'solid' : 'dashed',
          dashedValue: [4, 4],
        },
      },
    }) as string | null
    if (id) ids.push(id)
  }

  referenceOverlayIds.set(instanceId, ids)
}

/** Remove reference-level overlays for an indicator instance. */
function removeReferenceLevels(chart: Chart, instanceId: string): void {
  const ids = referenceOverlayIds.get(instanceId)
  if (!ids) return
  for (const id of ids) {
    chart.removeOverlay({ id })
  }
  referenceOverlayIds.delete(instanceId)
}

// ── helpers ────────────────────────────────────────────────────────────

/** Build a short description of an instance, e.g. "MA(5, 10, 30)" */
function instanceLabel(ind: Indicator): string {
  const params = ind.calcParams as number[]
  if (!params || params.length === 0) return ind.name
  return `${ind.name}(${params.join(', ')})`
}

// ── props ──────────────────────────────────────────────────────────────

interface Props {
  /** The klinecharts Chart instance (null before the chart mounts). */
  chart: Chart | null
}

// ── component ──────────────────────────────────────────────────────────

export default function IndicatorPicker({ chart }: Props) {
  const [open, setOpen] = useState(false)

  // Dummy state bumped after every add/remove so the component re-renders.
  const [, forceUpdate] = useState(0)

  // Which indicator instance's settings panel is currently open (instance id, or null).
  const [settingsFor, setSettingsFor] = useState<string | null>(null)

  // When the chart instance is recreated (e.g. symbol change), all old
  // indicator instances and their reference-level overlays are destroyed.
  // Clear the tracking map so we don't accumulate dead overlay IDs.
  useEffect(() => {
    referenceOverlayIds.clear()
  }, [chart])

  // Read the full list of active indicator instances from the chart.
  const activeInstances: Indicator[] = chart ? chart.getIndicators() : []

  /** Add a new instance of an indicator type with default params. */
  const addInstance = useCallback(
    (meta: IndicatorMeta): void => {
      if (!chart) return
      const result = meta.group === 'overlay'
        ? chart.createIndicator(meta.name, { pane: { id: 'candle_pane' } })
        : chart.createIndicator(meta.name)
      // createIndicator returns string|null for a single name; we pass a string so result is string|null.
      const id = result as string | null
      if (id) {
        addReferenceLevels(chart, id, meta.name)
        forceUpdate((n) => n + 1)
      }
    },
    [chart],
  )

  /** Remove a specific indicator instance by id. */
  const removeInstance = useCallback(
    (instanceId: string): void => {
      if (!chart) return
      removeReferenceLevels(chart, instanceId)
      chart.removeIndicator({ id: instanceId })
      setSettingsFor((prev) => (prev === instanceId ? null : prev))
      forceUpdate((n) => n + 1)
    },
    [chart],
  )

  /** Open settings for a specific instance. */
  const openSettings = useCallback(
    (e: React.MouseEvent, instanceId: string): void => {
      e.stopPropagation()
      setSettingsFor(instanceId)
    },
    [],
  )

  const closeSettings = useCallback((): void => setSettingsFor(null), [])

  // Group active instances by indicator name for display.
  const instancesByName = new Map<string, Indicator[]>()
  for (const inst of activeInstances) {
    const list = instancesByName.get(inst.name) ?? []
    list.push(inst)
    instancesByName.set(inst.name, list)
  }

  const overlayIndicators = INDICATORS.filter((i) => i.group === 'overlay')
  const subPaneIndicators = INDICATORS.filter((i) => i.group === 'sub-pane')

  // Resolve the indicator instance + metadata whose settings panel is open.
  const settingsInstance = settingsFor
    ? activeInstances.find((inst) => inst.id === settingsFor) ?? null
    : null
  const settingsMeta = settingsInstance
    ? INDICATORS.find((m) => m.name === settingsInstance.name) ?? null
    : null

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
          {/* ── Overlay group ─────────────────────────────── */}
          <div className="indicator-group">
            <div className="indicator-group-label">Overlay (on candles)</div>
            {overlayIndicators.map((meta) => {
              const instances = instancesByName.get(meta.name) ?? []
              return (
                <div key={meta.name} className="indicator-type-block">
                  {/* Type row: name + add button */}
                  <div className="indicator-type-row">
                    <span className="indicator-type-name">{meta.label}</span>
                    <button
                      className="indicator-add-btn"
                      onClick={() => addInstance(meta)}
                      type="button"
                      title={`Add ${meta.name}`}
                    >
                      +
                    </button>
                  </div>
                  {/* Instance rows */}
                  {instances.map((inst) => (
                    <div key={inst.id} className="indicator-instance-row">
                      <span className="indicator-instance-label">
                        {instanceLabel(inst)}
                      </span>
                      <span
                        className="indicator-gear"
                        onClick={(e) => openSettings(e, inst.id)}
                        title="Configure"
                      >
                        ⚙
                      </span>
                      <span
                        className="indicator-remove-instance"
                        onClick={() => removeInstance(inst.id)}
                        title="Remove"
                      >
                        ×
                      </span>
                    </div>
                  ))}
                  {/* Inline settings for the selected instance (if it belongs to this type) */}
                  {settingsInstance && settingsMeta && settingsInstance.name === meta.name && chart && (
                    <IndicatorSettings
                      chart={chart}
                      id={settingsInstance.id}
                      name={settingsInstance.name}
                      paramLabels={settingsMeta.paramLabels}
                      variableLength={settingsMeta.variableLength}
                      defaultParams={settingsMeta.defaultParams}
                      onClose={closeSettings}
                    />
                  )}
                </div>
              )
            })}
          </div>

          {/* ── Sub-pane group ───────────────────────────── */}
          <div className="indicator-group">
            <div className="indicator-group-label">Sub-pane (below chart)</div>
            {subPaneIndicators.map((meta) => {
              const instances = instancesByName.get(meta.name) ?? []
              return (
                <div key={meta.name} className="indicator-type-block">
                  {/* Type row */}
                  <div className="indicator-type-row">
                    <span className="indicator-type-name">{meta.label}</span>
                    <button
                      className="indicator-add-btn"
                      onClick={() => addInstance(meta)}
                      type="button"
                      title={`Add ${meta.name}`}
                    >
                      +
                    </button>
                  </div>
                  {/* Instance rows */}
                  {instances.map((inst) => (
                    <div key={inst.id} className="indicator-instance-row">
                      <span className="indicator-instance-label">
                        {instanceLabel(inst)}
                      </span>
                      <span
                        className="indicator-gear"
                        onClick={(e) => openSettings(e, inst.id)}
                        title="Configure"
                      >
                        ⚙
                      </span>
                      <span
                        className="indicator-remove-instance"
                        onClick={() => removeInstance(inst.id)}
                        title="Remove"
                      >
                        ×
                      </span>
                    </div>
                  ))}
                  {/* Inline settings (if this type owns the open settings) */}
                  {settingsInstance && settingsMeta && settingsInstance.name === meta.name && chart && (
                    <IndicatorSettings
                      chart={chart}
                      id={settingsInstance.id}
                      name={settingsInstance.name}
                      paramLabels={settingsMeta.paramLabels}
                      variableLength={settingsMeta.variableLength}
                      defaultParams={settingsMeta.defaultParams}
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
