/**
 * Timeframe label type and converters between the app's label format
 * and klinecharts v10 Period objects.
 *
 * The canonical timeframe list lives in backend/app/candles/timeframes.py
 * (TF_SECONDS dict). This module mirrors that list for the frontend.
 */

import type { Period } from 'klinecharts'

/** All timeframe labels the system knows about (matches backend TF_SECONDS keys). */
export type TimeframeLabel =
  | 'S5' | 'S10' | 'S15' | 'S30'
  | 'M1' | 'M3' | 'M5' | 'M15'
  | 'H1' | 'H4' | 'D1'

/**
 * Timeframes shown in the switcher UI.
 * Sub-minute timeframes (S5–S30) are excluded because they have no REST history —
 * the chart would show blank until the first live tick arrives.
 */
export const SWITCHER_TIMEFRAMES: TimeframeLabel[] = [
  'M1', 'M3', 'M5', 'M15', 'H1', 'H4', 'D1',
]

/** Mapping from our label strings to klinecharts Period objects. */
const LABEL_TO_PERIOD: Record<TimeframeLabel, Period> = {
  S5:  { type: 'second', span: 5 },
  S10: { type: 'second', span: 10 },
  S15: { type: 'second', span: 15 },
  S30: { type: 'second', span: 30 },
  M1:  { type: 'minute', span: 1 },
  M3:  { type: 'minute', span: 3 },
  M5:  { type: 'minute', span: 5 },
  M15: { type: 'minute', span: 15 },
  H1:  { type: 'hour',   span: 1 },
  H4:  { type: 'hour',   span: 4 },
  D1:  { type: 'day',    span: 1 },
}

/** Reverse lookup: Period -> label string, for the Period objects we define. */
const PERIOD_TO_LABEL = new Map<string, TimeframeLabel>(
  Object.entries(LABEL_TO_PERIOD).map(([label, period]) => [
    `${period.type}:${period.span}`,
    label as TimeframeLabel,
  ])
)

/**
 * Convert a timeframe label (e.g. 'M5') to a klinecharts Period object.
 *
 * Example:
 *   timeframeToPeriod('H4') → { type: 'hour', span: 4 }
 */
export function timeframeToPeriod(label: TimeframeLabel): Period {
  return LABEL_TO_PERIOD[label]
}

/**
 * Convert a klinecharts Period object back to a timeframe label.
 *
 * Throws if the Period does not match any known label.
 *
 * Example:
 *   periodToTimeframe({ type: 'minute', span: 5 }) → 'M5'
 */
export function periodToTimeframe(period: Period): TimeframeLabel {
  const key = `${period.type}:${period.span}`
  const label = PERIOD_TO_LABEL.get(key)
  if (!label) {
    throw new Error(`Unknown period: ${period.type} ${period.span}`)
  }
  return label
}
