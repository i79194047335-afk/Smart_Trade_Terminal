"""
Tests for the ``/ws/candles`` WebSocket endpoint (P1-S6).

No network is used: a ``FakeDataSource`` is injected via the same dependency
override used for the REST tests, seeded with canned history and a canned,
*finite* list of ticks. Because the tick list is finite, the endpoint's
``async for tick in stream`` loop ends naturally once all canned ticks are
replayed, closing the connection — no manual disconnect is needed to keep
these tests deterministic and fast.
"""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_data_source
from app.data.fake import FakeDataSource
from app.data.models import Candle, Tick
from app.main import app

SYMBOL = "BTCUSDT"


def m1_bar(i: int) -> Candle:
    """Build a distinct M1 bar at minute ``i``."""
    return Candle(
        time=i * 60,
        open=float(i),
        high=float(i) + 1,
        low=float(i) - 1,
        close=float(i) + 0.5,
    )


@pytest.fixture
def client_with_source() -> Iterator[tuple[TestClient, FakeDataSource]]:
    """Yield a test client whose data source is a controllable fake."""
    fake = FakeDataSource()
    app.dependency_overrides[get_data_source] = lambda: fake
    try:
        yield TestClient(app), fake
    finally:
        app.dependency_overrides.clear()


def test_seamless_seam_on_connect(
    client_with_source: tuple[TestClient, FakeDataSource],
) -> None:
    """The first live message opens at the last seeded close (no gap)."""
    client, fake = client_with_source
    # Seed 3 M1 bars; the engine drops the last as in-progress, so the last
    # *retained* close is minute 1's close (1.5).
    fake._history[(SYMBOL, "M1")] = [m1_bar(0), m1_bar(1), m1_bar(2)]
    # One tick, far later, at a very different price.
    fake._ticks[SYMBOL] = [Tick(symbol=SYMBOL, ts=300, price=9.9)]

    with client.websocket_connect("/ws/candles?symbol=BTCUSDT&timeframe=M1") as ws:
        message = ws.receive_json()

    assert message["open"] == 1.5  # seamless: continues from seeded close
    assert message["close"] == 9.9  # reflects the live tick's price


def test_multiple_ticks_update_forming_candle(
    client_with_source: tuple[TestClient, FakeDataSource],
) -> None:
    """Each tick in the same bucket pushes an updated forming candle."""
    client, fake = client_with_source
    fake._ticks[SYMBOL] = [
        Tick(symbol=SYMBOL, ts=0, price=100.0),
        Tick(symbol=SYMBOL, ts=1, price=105.0),  # new high
        Tick(symbol=SYMBOL, ts=2, price=95.0),  # new low
    ]

    with client.websocket_connect("/ws/candles?symbol=BTCUSDT&timeframe=M1") as ws:
        first = ws.receive_json()
        second = ws.receive_json()
        third = ws.receive_json()

    assert first == {
        "time": 0,
        "open": 100.0,
        "high": 100.0,
        "low": 100.0,
        "close": 100.0,
        "volume": 0.0,
    }
    assert second["high"] == 105.0
    assert third["low"] == 95.0
    assert third["close"] == 95.0


def test_subminute_opens_at_price_not_seed(
    client_with_source: tuple[TestClient, FakeDataSource],
) -> None:
    """Sub-minute timeframes open at the tick price, even with history seeded."""
    client, fake = client_with_source
    fake._history[(SYMBOL, "M1")] = [m1_bar(0), m1_bar(1), m1_bar(2)]
    fake._ticks[SYMBOL] = [Tick(symbol=SYMBOL, ts=300, price=9.9)]

    with client.websocket_connect("/ws/candles?symbol=BTCUSDT&timeframe=S5") as ws:
        message = ws.receive_json()

    assert message["open"] == 9.9  # sub-minute has no seam; opens at price


def test_unknown_timeframe_closes_before_accept(
    client_with_source: tuple[TestClient, FakeDataSource],
) -> None:
    """An unrecognised timeframe is rejected before the handshake completes."""
    client, _ = client_with_source
    from starlette.websockets import WebSocketDisconnect

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/candles?symbol=BTCUSDT&timeframe=M2") as ws:
            ws.receive_json()


def test_no_ticks_yields_no_messages(
    client_with_source: tuple[TestClient, FakeDataSource],
) -> None:
    """With an empty tick stream, the server closes the socket, sending nothing."""
    client, _ = client_with_source
    from starlette.websockets import WebSocketDisconnect

    # fake._ticks has no entry for SYMBOL -> stream_ticks yields nothing ->
    # the server closes the socket itself (see the `else` branch in
    # ws_candles.py) instead of leaving the client waiting forever.
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/candles?symbol=BTCUSDT&timeframe=M1") as ws:
            ws.receive_json()
