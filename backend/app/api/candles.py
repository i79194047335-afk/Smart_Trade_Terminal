"""
The ``/candles`` REST endpoint.

Returns the history of *closed* candles for a symbol and timeframe. It wires
together the pieces already built: it loads history from a ``DataSource``
(Binance today), feeds it through the pure ``CandleEngine`` (which drops the
still-forming bar and aggregates M3/M5/M15 from M1), and returns the closed
candles for the requested timeframe.

The currently-forming candle is deliberately NOT returned here — that live,
updating bar is delivered over the WebSocket stream (P1-S6). This endpoint is
history only, which keeps it simple and cacheable.

``load_history_into_engine`` is shared with the WebSocket endpoint
(``app.api.ws_candles``), which needs the same history seeded into its own
engine for the seamless history→live seam, even though it never sends that
history over the socket.
"""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_data_source
from app.api.schemas import CandleOut
from app.candles.engine import CandleEngine
from app.candles.timeframes import AGGREGATED_FROM_M1, READY_DIRECT
from app.candles.timeframes import TF_SECONDS
from app.data.base import DataSource

router = APIRouter()


async def load_history_into_engine(
    engine: CandleEngine, source: DataSource, symbol: str, timeframe: str
) -> None:
    """Seed ``engine`` with history for ``timeframe`` using the standard
    loading strategy: H1/H4/D1 are loaded ready from the provider; M1 and the
    aggregated M3/M5/M15 are built from M1 history; sub-minute timeframes
    (S5..S30) are left empty (they are live-only).
    """
    if timeframe in READY_DIRECT:
        bars = await source.load_history(symbol, timeframe)
        engine.load_ready_history(timeframe, bars)
    elif timeframe == "M1" or timeframe in AGGREGATED_FROM_M1:
        m1_bars = await source.load_history(symbol, "M1")
        engine.load_m1_history(m1_bars)
    # else: sub-minute (S5..S30) — nothing to load, history stays empty.


@router.get("/candles", response_model=list[CandleOut])
async def get_candles(
    symbol: str = Query(..., description="Instrument symbol, e.g. BTCUSDT"),
    timeframe: str = Query(..., description="Timeframe label, e.g. M1, M5, H1, D1"),
    source: DataSource = Depends(get_data_source),
) -> list[CandleOut]:
    """Return closed candles for ``symbol`` at ``timeframe``.

    Raises:
        HTTPException 422: if the timeframe label is not recognised.
    """
    if timeframe not in TF_SECONDS:
        raise HTTPException(
            status_code=422,
            detail=f"unknown timeframe {timeframe!r}",
        )

    engine = CandleEngine(symbol)
    await load_history_into_engine(engine, source, symbol, timeframe)

    closed = engine.history(timeframe)
    return [
        CandleOut(
            time=candle.time,
            open=candle.open,
            high=candle.high,
            low=candle.low,
            close=candle.close,
            volume=candle.volume,
        )
        for candle in closed
    ]
