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

      {/* Chart area wrapper: flex:1 fills remaining height, position:relative
          allows the crosshair legend to overlay the chart canvas. */}
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        {/* klinecharts mounts into this div. Inline styles only — the
            library reads offsetWidth/offsetHeight, which depend on the
            container filling the parent. */}
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
        <CrosshairLegend chart={chart} />
      </div>
    </div>
  )
}
