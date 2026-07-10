/**
 * A horizontal row of timeframe buttons.
 *
 * Highlights the currently-active timeframe so the user can see at a glance
 * which period the chart is displaying.  Clicking another button calls
 * onChange, which the parent wires to the chart engine's setPeriod.
 */

import type { TimeframeLabel } from '../api/timeframes'

interface Props {
  /** The list of timeframe labels to display (e.g. from SWITCHER_TIMEFRAMES). */
  timeframes: TimeframeLabel[]
  /** The currently-selected timeframe. */
  current: TimeframeLabel
  /** Called when the user clicks a different timeframe button. */
  onChange: (tf: TimeframeLabel) => void
}

export default function TimeframeSwitcher({ timeframes, current, onChange }: Props) {
  return (
    <div className="tf-switcher">
      {timeframes.map((tf) => (
        <button
          key={tf}
          className={`tf-btn${tf === current ? ' active' : ''}`}
          onClick={() => onChange(tf)}
          type="button"
        >
          {tf}
        </button>
      ))}
    </div>
  )
}
