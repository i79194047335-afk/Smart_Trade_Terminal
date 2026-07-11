/**
 * ChartEngine — a thin wrapper around klinecharts v10 (beta3).
 *
 * The rest of the app never imports klinecharts directly; it goes through this
 * module.  That keeps the charting library replaceable (architecture rule #1).
 *
 * klinecharts v10 uses a DataLoader object instead of the old v9 imperative
 * methods (applyNewData, updateData, …).  The DataLoader is set once via
 * chart.setDataLoader() and the chart calls getBars / subscribeBar /
 * unsubscribeBar as needed.
 */

import {
  init,
  dispose,
  type Chart,
  type KLineData,
  type DataLoader,
  type DataLoaderGetBarsParams,
  type DataLoaderSubscribeBarParams,
} from 'klinecharts'
import type { CandleOut } from '../api/types'
import { timeframeToPeriod, periodToTimeframe, type TimeframeLabel } from '../api/timeframes'

// ── helpers ──────────────────────────────────────────────────────────

/**
 * Convert a backend CandleOut (time in seconds) into the KLineData format
 * klinecharts expects (timestamp in milliseconds).
 */
function toKLineData(c: CandleOut): KLineData {
  return {
    timestamp: c.time * 1000, // backend sends seconds, chart needs ms
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume,
  }
}

/**
 * Build the REST URL for fetching historical candles.
 * The Vite dev server proxies /candles → backend, so a relative URL works.
 */
function restUrl(symbol: string, timeframe: TimeframeLabel): string {
  return `/candles?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`
}

/**
 * Build the WebSocket URL for live forming-candle updates.
 * Uses wss: when the page is served over https:, ws: otherwise.
 */
function wsUrl(symbol: string, timeframe: TimeframeLabel): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws/candles?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}`
}

// ── engine factory ───────────────────────────────────────────────────

export interface ChartEngineHandle {
  /** Switch the chart to a different timeframe. */
  setTimeframe: (tf: TimeframeLabel) => void
  /** Return the underlying klinecharts Chart instance (null before init). */
  getChart: () => Chart | null
  /** Tear down the chart, close the WebSocket, free resources. */
  destroy: () => void
}

/**
 * Create and mount a klinecharts instance into `container`, wired to the
 * backend REST + WebSocket endpoints for the given symbol and timeframe.
 *
 * Returns a handle with `setTimeframe` and `destroy`.  The caller is
 * responsible for calling `destroy()` on unmount / cleanup.
 */
export function createChartEngine(
  container: HTMLElement,
  options: { symbol: string; timeframe: TimeframeLabel },
): ChartEngineHandle {
  // ── 1. initialise the chart ──────────────────────────────────────
  const chart: Chart | null = init(container)
  if (!chart) {
    throw new Error('klinecharts.init() returned null — check the container element')
  }

  // Track the live WebSocket so we can close it on timeframe switch / destroy.
  let activeSocket: WebSocket | null = null

  // ── 2. set the trading symbol ────────────────────────────────────
  chart.setSymbol({ ticker: options.symbol })

  // ── 3. define the DataLoader ─────────────────────────────────────
  const dataLoader: DataLoader = {
    /**
     * Called by the chart when it needs candles.
     *
     * - type 'init':   first render, setSymbol(), or setPeriod().
     *                  Fetch history from REST and feed it to the chart.
     * - other types:   pagination (forward/backward) — not implemented yet.
     *                  Return an empty array with `more=false` to signal
     *                  "no more data".
     */
    getBars: async (params: DataLoaderGetBarsParams): Promise<void> => {
      if (params.type !== 'init') {
        // Pagination is out of scope for P1-S7.
        params.callback([], false)
        return
      }

      try {
        const timeframe = periodToTimeframe(params.period)
        const url = restUrl(params.symbol.ticker, timeframe)
        const response = await fetch(url)
        if (!response.ok) {
          console.error('Failed to fetch candles:', response.status, response.statusText)
          params.callback([])
          return
        }
        const candles: CandleOut[] = await response.json()
        const klineData: KLineData[] = candles.map(toKLineData)
        params.callback(klineData)
      } catch (err) {
        console.error('Error fetching candles:', err)
        params.callback([])
      }
    },

    /**
     * Called automatically by the chart after a successful getBars('init').
     * Open a WebSocket to receive live forming-candle updates.
     *
     * Each incoming message is a single CandleOut JSON object. We convert
     * it to KLineData and pass it to the callback — the chart figures out
     * whether to append a new bar or update the last one.
     */
    subscribeBar: (params: DataLoaderSubscribeBarParams): void => {
      const timeframe = periodToTimeframe(params.period)
      const url = wsUrl(params.symbol.ticker, timeframe)
      const socket = new WebSocket(url)
      activeSocket = socket

      socket.onmessage = (event: MessageEvent): void => {
        try {
          const candle: CandleOut = JSON.parse(event.data as string)
          const klineData: KLineData = toKLineData(candle)
          params.callback(klineData)
        } catch (err) {
          console.error('Error parsing WebSocket message:', err)
        }
      }

      socket.onerror = (event: Event): void => {
        console.error('WebSocket error:', event)
      }
    },

    /**
     * Called automatically by the chart before a new getBars('init') —
     * e.g. when setPeriod() or setSymbol() is called.  Close the old
     * WebSocket so we don't leak connections.
     */
    unsubscribeBar: (): void => {
      if (activeSocket) {
        activeSocket.close()
        activeSocket = null
      }
    },
  }

  chart.setDataLoader(dataLoader)

  // ── 4. set the initial timeframe (triggers the first load) ───────
  chart.setPeriod(timeframeToPeriod(options.timeframe))

  // ── 5. return the public handle ──────────────────────────────────
  return {
    setTimeframe: (tf: TimeframeLabel): void => {
      // setPeriod triggers unsubscribeBar → resetData → getBars('init') → subscribeBar
      chart.setPeriod(timeframeToPeriod(tf))
    },

    getChart: (): Chart | null => chart,

    destroy: (): void => {
      if (activeSocket) {
        activeSocket.close()
        activeSocket = null
      }
      dispose(container)
    },
  }
}
