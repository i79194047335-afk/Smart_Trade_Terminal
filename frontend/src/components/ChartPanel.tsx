/**
 * ChartPanel — top-level component that composes the TradingView-style
 * toolbar and the chart area into a full-page trading terminal.
 *
 * It owns the current timeframe as React state (so the switcher buttons
 * re-render correctly) and forwards changes to the chart engine via the
 * useChartEngine hook (which updates the chart without re-creating it).
 *
 * P2-S4: replaced the ad-hoc top bar with the new Toolbar component.
 */

import { useState } from 'react'
import { useChartEngine } from '../chart/useChartEngine'
import { SWITCHER_TIMEFRAMES, type TimeframeLabel } from '../api/timeframes'
import Toolbar from './Toolbar'
import CrosshairLegend from './CrosshairLegend'

export default function ChartPanel() {
  const [timeframe, setTimeframe] = useState<TimeframeLabel>('M1')

  const { containerRef, setTimeframe: setChartTimeframe, chart } = useChartEngine('BTCUSDT', 'M1')

  const handleTfChange = (tf: TimeframeLabel): void => {
    setTimeframe(tf)
    setChartTimeframe(tf)
  }

  return (
    <div className="terminal-shell">
      {/* TradingView-style toolbar. */}
      <Toolbar
        symbol="BTCUSDT"
        timeframes={SWITCHER_TIMEFRAMES}
        currentTimeframe={timeframe}
        onTimeframeChange={handleTfChange}
        chart={chart}
      />

      {/* The chart fills the remaining space below the toolbar.
          The wrapper div is position:relative so the crosshair legend
          (absolutely positioned) overlays the chart canvas without being
          a child of the klinecharts container (which the library clears). */}
      <div className="chart-area">
        <div ref={containerRef} className="chart-container" />
        <CrosshairLegend chart={chart} />
      </div>
    </div>
  )
}
