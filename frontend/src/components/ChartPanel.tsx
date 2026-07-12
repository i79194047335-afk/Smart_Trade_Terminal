/**
 * ChartPanel — top-level component that composes the chart area and the
 * timeframe switcher into a full-page trading view.
 *
 * It owns the current timeframe as React state (so the switcher buttons
 * re-render correctly) and forwards changes to the chart engine via the
 * useChartEngine hook (which updates the chart without re-creating it).
 */

import { useState } from 'react'
import { useChartEngine } from '../chart/useChartEngine'
import { SWITCHER_TIMEFRAMES, type TimeframeLabel } from '../api/timeframes'
import TimeframeSwitcher from './TimeframeSwitcher'
import IndicatorPicker from './IndicatorPicker'
import CrosshairLegend from './CrosshairLegend'

export default function ChartPanel() {
  // Track the active timeframe so the switcher highlights the right button.
  const [timeframe, setTimeframe] = useState<TimeframeLabel>('M1')

  // Mount the chart engine.  setChartTimeframe talks to klinecharts directly;
  // it does NOT cause a React re-render.
  const { containerRef, setTimeframe: setChartTimeframe, chart } = useChartEngine('BTCUSDT', 'M1')

  /** Called when the user clicks a timeframe button. */
  const handleTfChange = (tf: TimeframeLabel): void => {
    setTimeframe(tf)        // update the button highlight (React state)
    setChartTimeframe(tf)   // tell the chart to switch periods (ref, no re-render)
  }

  return (
    <div style={{ width: '100%', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top bar: timeframe switcher + indicator picker. */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <TimeframeSwitcher
          timeframes={SWITCHER_TIMEFRAMES}
          current={timeframe}
          onChange={handleTfChange}
        />
        <IndicatorPicker chart={chart} />
      </div>
      {/* The chart mounts into this div; it fills the remaining space.
          position: relative lets the crosshair legend (absolutely positioned)
          overlay the chart canvas. */}
      <div ref={containerRef} style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <CrosshairLegend chart={chart} />
      </div>
    </div>
  )
}
