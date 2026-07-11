/**
 * React hook that manages the lifecycle of a ChartEngine instance.
 *
 * The chart engine is stored in a ref (NOT in React state) so that
 * setTimeframe can update the chart without triggering a re-render.
 * A re-render would re-run the useEffect, destroying and recreating
 * the chart — an infinite loop.
 */

import { useEffect, useRef, useCallback, useState } from 'react'
import { createChartEngine, type ChartEngineHandle } from './ChartEngine'
import type { Chart } from 'klinecharts'
import type { TimeframeLabel } from '../api/timeframes'

export interface UseChartEngineResult {
  /** Attach this ref to the chart container <div>. */
  containerRef: React.RefObject<HTMLDivElement | null>
  /** Switch the chart to a different timeframe. */
  setTimeframe: (tf: TimeframeLabel) => void
  /** The underlying klinecharts Chart instance (null until mounted). */
  chart: Chart | null
}

/**
 * Mount a klinecharts chart inside a container div, wired to the symbol
 * and starting at `initialTimeframe`.
 *
 * The effect re-runs only when `symbol` changes.  Timeframe switches
 * happen through the returned `setTimeframe` function and do NOT
 * recreate the chart.
 */
export function useChartEngine(
  symbol: string,
  initialTimeframe: TimeframeLabel,
): UseChartEngineResult {
  // The DOM node the chart mounts into.
  const containerRef = useRef<HTMLDivElement | null>(null)

  // Holds the engine handle returned by createChartEngine.
  // Using a ref so setTimeframe can call engine.setTimeframe() directly
  // without causing a React re-render (which would destroy the chart).
  const engineRef = useRef<ChartEngineHandle | null>(null)

  // Track the chart instance so components like IndicatorPicker can use it.
  // Null until the container mounts and the engine creates the chart.
  const [chart, setChart] = useState<Chart | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return // container not yet mounted
    }

    // Create the chart engine and store it.
    const engine = createChartEngine(container, { symbol, timeframe: initialTimeframe })
    engineRef.current = engine

    // Expose the chart instance to React state so consumers re-render.
    setChart(engine.getChart())

    // Cleanup on unmount or when `symbol` changes.
    return () => {
      engine.destroy()
      engineRef.current = null
      setChart(null)
    }
  }, [symbol]) // eslint-disable-line react-hooks/exhaustive-deps
  // initialTimeframe is intentionally excluded — changing the timeframe
  // should not recreate the chart; it's handled via setTimeframe below.

  const setTimeframe = useCallback((tf: TimeframeLabel): void => {
    engineRef.current?.setTimeframe(tf)
  }, [])

  return { containerRef, setTimeframe, chart }
}
