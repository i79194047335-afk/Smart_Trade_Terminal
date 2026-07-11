/**
 * Shared types that mirror the backend API schemas.
 *
 * These are hand-written copies of the Pydantic models in
 * backend/app/api/schemas.py. In the future they will be generated
 * automatically from the OpenAPI schema (architecture rule #5).
 */

/** Mirrors backend CandleOut (backend/app/api/schemas.py).
 *
 * One OHLC candle as returned by GET /candles and the /ws/candles
 * WebSocket stream. `time` is Unix seconds — the chart layer
 * converts it to milliseconds for klinecharts.
 */
export interface CandleOut {
  time: number // Unix seconds (UTC)
  open: number
  high: number
  low: number
  close: number
  volume: number
}
