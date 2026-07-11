"""
The ``/ws/candles`` WebSocket endpoint.

Streams live updates of the currently-forming candle for one symbol and
timeframe. History (closed candles) is NOT sent here — the frontend gets that
once via GET /candles (P1-S5); this endpoint exists purely to keep the last,
still-forming candle updating in real time.

Lifecycle per connection:
1. Validate the timeframe; reject unknown ones before accepting the socket.
2. Accept the connection.
3. Seed a fresh CandleEngine with history for the requested symbol/timeframe
   (the same loading strategy as the REST endpoint, via the shared
   ``load_history_into_engine`` helper) — this is required so the first live
   candle opens seamlessly (see CandleEngine's history->live seam), even
   though the historical bars themselves are never sent over this socket.
4. Subscribe to the data source's live tick stream and, for every tick,
   update the engine and push the current forming candle to the client as
   JSON (the same shape as CandleOut).
5. On disconnect or any error, stop cleanly: explicitly close the async
   tick-stream generator so it does not linger past the connection's
   lifetime.

Scope note: this endpoint opens one upstream provider connection per
connected browser client. That is intentionally simple for the first visible
chart; connection pooling/fan-out across multiple browser clients is a
future optimisation, not required here.

Resilience note: automatic reconnection to the upstream provider on a
dropped connection is out of scope here — that is tracked separately as
P1-S4b (Binance adapter hardening).
"""

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect

from app.api.candles import load_history_into_engine
from app.api.deps import get_data_source
from app.api.schemas import CandleOut
from app.candles.engine import CandleEngine
from app.candles.timeframes import TF_SECONDS
from app.data.base import DataSource

router = APIRouter()


@router.websocket("/ws/candles")
async def ws_candles(
    websocket: WebSocket,
    symbol: str,
    timeframe: str,
    source: DataSource = Depends(get_data_source),
) -> None:
    """Stream the live forming candle for ``symbol``/``timeframe``.

    Query parameters are sent as part of the WebSocket URL, e.g.
    ``/ws/candles?symbol=BTCUSDT&timeframe=M1``.

    Args:
        websocket: The connection.
        symbol: Instrument symbol.
        timeframe: Timeframe label; must be one of the known timeframes, or
            the connection is closed with code 1008 (policy violation)
            before being accepted.
        source: Market-data source (Binance in prod, a fake in tests).
    """
    if timeframe not in TF_SECONDS:
        await websocket.close(code=1008)
        return

    await websocket.accept()

    engine = CandleEngine(symbol)
    await load_history_into_engine(engine, source, symbol, timeframe)

    stream = source.stream_ticks(symbol)
    try:
        async for tick in stream:
            engine.process_tick(tick)
            current = engine.current(timeframe)
            if current is not None:
                await websocket.send_json(
                    CandleOut(
                        time=current.time,
                        open=current.open,
                        high=current.high,
                        low=current.low,
                        close=current.close,
                        volume=current.volume,
                    ).model_dump()
                )
    except WebSocketDisconnect:
        # Normal client-initiated disconnect — nothing more to do.
        pass
    else:
        # The tick stream ended on its own (the provider closed it, or in
        # tests a finite fake stream ran out) rather than the client
        # disconnecting. Close our side explicitly so the client is not
        # left waiting indefinitely for a message that will never arrive.
        await websocket.close()
    finally:
        # Close the tick stream explicitly. Leaving an in-progress async
        # generator to be garbage-collected can raise a RuntimeError during
        # interpreter cleanup (observed while manually testing the Binance
        # adapter's live stream in P1-S4).
        await stream.aclose()
