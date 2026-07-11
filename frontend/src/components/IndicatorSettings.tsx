/**
 * IndicatorSettings — a small inline form that lets the user edit one
 * indicator's calcParams and apply the change immediately via
 * chart.overrideIndicator().
 *
 * Two modes:
 * - Variable-length (MA, EMA, VOL): the user may add or remove values
 *   (each value = one line's period). At least one value is required.
 * - Fixed-length (BOLL, MACD, KDJ, OBV): the slot count is locked; the
 *   user may change values but not add or remove slots.
 */

import { useState, useCallback } from 'react'
import type { Chart } from 'klinecharts'

// ── props ──────────────────────────────────────────────────────────────

interface Props {
  /** The klinecharts Chart instance. */
  chart: Chart
  /** Which indicator to configure, e.g. 'MA'. */
  name: string
  /** Human-readable labels for each calcParams slot. */
  paramLabels: string[]
  /** True if the user may add/remove values (MA, EMA, VOL). */
  variableLength: boolean
  /** The library's default calcParams (used by the Reset button). */
  defaultParams: number[]
  /** Close the settings form. */
  onClose: () => void
}

// ── helpers ────────────────────────────────────────────────────────────

/**
 * The step to use for a number input, depending on which parameter slot.
 * Most slots expect integers (step=1). BOLL's Std Dev (index 1) accepts
 * decimals, so we use step=0.1 there.
 */
function inputStep(indicatorName: string, index: number): string {
  if (indicatorName === 'BOLL' && index === 1) return '0.1'
  return '1'
}

/**
 * Get a label for the i-th parameter. Uses paramLabels if available,
 * otherwise falls back to "Period N".
 */
function slotLabel(paramLabels: string[], index: number): string {
  if (index < paramLabels.length) return paramLabels[index]
  return `Period ${index + 1}`
}

/**
 * Check whether every value in the array is a valid positive number.
 * For integer-only indicators we also reject decimals (except BOLL Std Dev).
 */
function isValid(values: number[], indicatorName: string): boolean {
  if (values.length === 0) return false
  return values.every((v, i) => {
    if (isNaN(v) || v <= 0) return false
    // BOLL Std Dev may be a decimal; all other slots must be integers.
    if (indicatorName === 'BOLL' && i === 1) return true
    return Number.isInteger(v)
  })
}

// ── component ──────────────────────────────────────────────────────────

export default function IndicatorSettings({
  chart,
  name,
  paramLabels,
  variableLength,
  defaultParams,
  onClose,
}: Props) {
  /**
   * Current working values as strings (what the input elements hold).
   *
   * The lazy initializer reads the current calcParams from the chart so the
   * form is pre-filled when it opens. The component remounts each time the
   * user opens settings for an indicator, so no useEffect is needed.
   */
  const [rawValues, setRawValues] = useState<string[]>(() => {
    const indicators = chart.getIndicators({ name })
    const current = indicators[0]?.calcParams ?? defaultParams
    return current.map(String)
  })

  // ── value change / add / remove ──────────────────────────────────

  /** Update one slot's string value. */
  const handleChange = useCallback(
    (index: number, next: string): void => {
      setRawValues((prev) => {
        const copy = [...prev]
        copy[index] = next
        return copy
      })
    },
    [],
  )

  /** Append a new slot (variable-length only). The new value is the last
   *  value + 10, or 10 if the list is empty. */
  const handleAdd = useCallback((): void => {
    setRawValues((prev) => {
      const last = prev.length > 0 ? Number(prev[prev.length - 1]) : 0
      const next = last > 0 ? last + 10 : 10
      return [...prev, String(next)]
    })
  }, [])

  /** Remove the slot at `index` (variable-length only; never below 1). */
  const handleRemove = useCallback(
    (index: number): void => {
      setRawValues((prev) => {
        if (prev.length <= 1) return prev // keep at least one
        const copy = [...prev]
        copy.splice(index, 1)
        return copy
      })
    },
    [],
  )

  // ── apply / reset ─────────────────────────────────────────────────

  const numeric = rawValues.map(Number)
  const valid = isValid(numeric, name)

  /** Apply current values to the chart via overrideIndicator. */
  const handleApply = useCallback((): void => {
    if (!valid) return
    chart.overrideIndicator({ name, calcParams: numeric })
    onClose()
  }, [chart, name, numeric, valid, onClose])

  /** Reset to the library's default calcParams and apply them. */
  const handleReset = useCallback((): void => {
    chart.overrideIndicator({ name, calcParams: defaultParams })
    setRawValues(defaultParams.map(String))
  }, [chart, name, defaultParams])

  /** Stop click propagation so the gear button doesn't toggle the indicator. */
  const stopClick = (e: React.MouseEvent): void => {
    e.stopPropagation()
  }

  // Find the first invalid index for inline error display.
  const firstInvalidIdx = valid
    ? -1
    : numeric.findIndex((v, i) => {
        if (isNaN(v) || v <= 0) return true
        if (name === 'BOLL' && i === 1) return false
        return !Number.isInteger(v)
      })

  // ── render ─────────────────────────────────────────────────────────

  return (
    <div className="indicator-settings" onClick={stopClick}>
      <div className="indicator-settings-header">
        <span>{name} Settings</span>
        <button className="settings-close-btn" onClick={onClose} type="button">
          ✕
        </button>
      </div>

      <div className="indicator-settings-fields">
        {rawValues.map((raw, i) => (
          <div className="settings-field" key={i}>
            <label className="settings-label">{slotLabel(paramLabels, i)}</label>
            <div className="settings-input-row">
              <input
                type="number"
                className={`settings-input${firstInvalidIdx === i ? ' invalid' : ''}`}
                value={raw}
                min="1"
                step={inputStep(name, i)}
                onChange={(e) => handleChange(i, e.target.value)}
              />
              {variableLength && (
                <button
                  className="settings-remove-btn"
                  onClick={() => handleRemove(i)}
                  type="button"
                  disabled={rawValues.length <= 1}
                  title="Remove this line"
                >
                  ×
                </button>
              )}
            </div>
            {firstInvalidIdx === i && (
              <span className="settings-error">
                Enter a positive{name === 'BOLL' && i === 1 ? '' : ' whole'} number
              </span>
            )}
          </div>
        ))}
      </div>

      {variableLength && (
        <button
          className="settings-add-btn"
          onClick={handleAdd}
          type="button"
        >
          + Add line
        </button>
      )}

      <div className="indicator-settings-actions">
        <button
          className="settings-apply-btn"
          onClick={handleApply}
          type="button"
          disabled={!valid}
        >
          Apply
        </button>
        <button
          className="settings-reset-btn"
          onClick={handleReset}
          type="button"
        >
          Reset
        </button>
      </div>
    </div>
  )
}
