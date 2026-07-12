/**
 * Toolbar — TradingView-style top bar with symbol display, timeframe pills,
 * and indicators dropdown.
 *
 * Replaces the ad-hoc top bar from earlier phases with a polished,
 * professional layout consistent with the dark shell.
 *
 * P2-S4: UI polish pass.
 */

import type { TimeframeLabel } from '../api/timeframes'
import TimeframeSwitcher from './TimeframeSwitcher'
import IndicatorPicker from './IndicatorPicker'
import type { Chart } from 'klinecharts'

interface Props {
  symbol: string
  timeframes: TimeframeLabel[]
  currentTimeframe: TimeframeLabel
  onTimeframeChange: (tf: TimeframeLabel) => void
  chart: Chart | null
}

export default function Toolbar({
  symbol,
  timeframes,
  currentTimeframe,
  onTimeframeChange,
  chart,
}: Props) {
  return (
    <div className="toolbar">
      {/* ── Left section: symbol ─────────────────────────── */}
      <div className="toolbar-left">
        <div className="toolbar-symbol" title={symbol}>
          <span className="toolbar-symbol-icon">◆</span>
          <span className="toolbar-symbol-text">{symbol}</span>
        </div>
      </div>

      {/* ── Center section: timeframe pills ──────────────── */}
      <div className="toolbar-center">
        <TimeframeSwitcher
          timeframes={timeframes}
          current={currentTimeframe}
          onChange={onTimeframeChange}
        />
      </div>

      {/* ── Right section: tools ──────────────────────────── */}
      <div className="toolbar-right">
        <IndicatorPicker chart={chart} />
      </div>
    </div>
  )
}
