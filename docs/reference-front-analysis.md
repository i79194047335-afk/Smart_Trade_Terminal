# Reference Frontend Analysis

> **Source:** `Example_front_structure/` — a working vanilla-JS trading frontend
> from an earlier project by the maintainer. Built on **LightweightCharts**,
> ~5100 lines across `index.html` + 8 JS modules.
>
> **Purpose of this document:** decide what to reuse, what to adapt, and what
> to ignore. The reference is a source of *proven design decisions and hard-won
> bug fixes* — not code to copy verbatim.

---

## 1. The critical caveat: different chart library

The reference uses **LightweightCharts** (TradingView's OSS library). Our
terminal uses **klinecharts v10**. This is not a detail — it inverts the
answer to "should we reuse the indicator code?"

| | LightweightCharts (reference) | klinecharts v10 (ours) |
|---|---|---|
| Built-in indicators | **None.** You compute them yourself. | **~50 built-in**, registered and ready. |
| Adding an indicator | `chart.addSeries(LineSeries, …)` + your own math + `setData()` | `chart.createIndicator('MA')` |
| Changing parameters | Recompute your math, `setData()` again | `chart.overrideIndicator({name, calcParams})` |
| Sub-panes | Manual: `addSeries(…, paneIndex)` | Automatic |
| Drawing tools | **None.** Hand-rolled canvas overlay. | Built-in overlay system |

**Consequence:** the reference's `IndicatorMath` (638 lines of SMA/EMA/BOLL/RSI/
MACD/Stochastic math) exists *only because LightweightCharts ships no
indicators*. We do not need it — klinecharts computes these internally. Porting
it would mean throwing away the library's engine and reimplementing it worse.

**So: do NOT rewrite our P2-S3 indicator settings using the reference's
approach.** Our `overrideIndicator`-based implementation is correct and simpler.
What we *should* take from the reference is the **UX and feature ideas** below.

---

## 2. What to take — by priority

### 2.1 HIGH VALUE — indicator UX ideas (applies to P2-S3 / a follow-up)

The reference's indicator *math* is useless to us, but its indicator *UX* is
ahead of ours. Ideas worth adopting:

| Idea | Reference implementation | Our status |
|---|---|---|
| **Per-instance indicators** | Each add creates a new instance with its own id (`sma_1`, `sma_2`). You can have two SMAs with different periods and colors. | ❌ We key by name — one MA total. `overrideIndicator({name})` hits all instances. |
| **Colour + line width per indicator** | `inst.color`, `inst.lineWidth`, editable. | ❌ We only expose `calcParams`. |
| **Crosshair legend** | A `pointer-events:none` div in the top-left listing active indicators with their params: `SMA(20)`, `BB(20,2)`. Updated on `subscribeCrosshairMove`. | ❌ Absent. High value, low effort. |
| **Reference levels on oscillators** | RSI/Stochastic panes get 0/20/50/80/100 price lines drawn automatically. | ❌ Absent. |
| **User-resizable sub-panes, persisted** | Pane "stretch factors" saved to storage, restored on rebuild/reload. Survives TF switches. | ❌ Absent (P4 territory). |

**Recommendation:** fold "colour + width per indicator" and "crosshair legend"
into a small follow-up step after P2-S3. Per-instance indicators is a bigger
design change — worth doing, but as its own step.

### 2.2 HIGH VALUE — performance pattern (`updateLast`)

`indicators.js:356` documents a real problem and its fix:

> Instead of recomputing every indicator over the whole candle array on every
> tick (O(n) per tick → freezes on long M1 history), this recomputes each
> indicator only over a short trailing window and pushes a single point.

The insight generalises beyond indicators: **on every live tick, do O(1) work,
not O(history)**. The reference's `_tailLen()` encodes how long a warmup tail
each indicator type needs to stay numerically exact.

klinecharts handles indicator recomputation internally, so we likely don't need
this *for indicators*. But keep the principle in mind for anything we compute
ourselves per-tick (P5 backtesting, custom indicators, alerts).

### 2.3 HIGH VALUE — drawing tools (P3)

`drawing-engine.js` (672 lines) is a hand-rolled canvas overlay because
LightweightCharts has no drawing tools. **klinecharts v10 has a built-in overlay
system** — so again, do not port this file. But it encodes real design decisions
worth stealing:

**Coordinate model.** Drawings are stored in **(time, price)** space, not pixels.
On every render they're projected to screen coords via
`timeToCoordinate` / `priceToCoordinate`. This is why they survive zoom, pan,
and timeframe switches. Any drawing system must do this — confirm klinecharts'
overlay API does it too (it should).

**`TimeMapper` (`time-mapper.js`, 41 lines).** A drawing's anchor time may not
land exactly on a bar. The mapper *buckets* the time down to the current
timeframe (`floor(time / tfSeconds) * tfSeconds`) before asking the chart for an
X coordinate, with a fallback to the raw time. Without this, drawings jump or
vanish when you switch timeframes. **This is the kind of bug that costs a day to
find.** If klinecharts' overlays don't handle it, we need the same trick.

**Render throttling.** `render()` guards with a `renderPending` flag +
`requestAnimationFrame`, so a burst of crosshair/range events coalesces into one
paint per frame.

**Hit-testing.** Separate `hitTestLine` (point-to-segment distance, 6px
threshold), `hitTestPoint` (endpoint handles, 6px radius), and
`hitTestPositionHandle` (8px). Endpoint handles take priority over the body —
otherwise you can never grab an endpoint that sits on the line.

**Line clipping.** Trend lines extend to the right edge but are clipped at the
pane's top/bottom so they never paint over the axes. Fiddly geometry, already
solved (`drawing-engine.js:124-157`).

**Drawing types shipped:** trend line (with right-extension), rectangle (fill,
optional midline, optional right-extension), horizontal line, price alert,
position tool.

### 2.4 HIGH VALUE — the position tool (P5/P6, or earlier)

`position-tool.js` is genuinely reusable — it is **pure math, no chart library
involved.** A TradingView-style long/short position box: entry / stop / target,
draggable, with a live panel showing R:R, risk in pips and USD, and lot size.

The sizing model is *fixed fractional risk*: position size is chosen so that
hitting the stop loses exactly `deposit × riskPct%`. It handles USD-quote vs
USD-base pairs differently for the conversion (`position-tool.js:85-97`) and
knows JPY pairs use a 0.01 pip.

**This file ports to TypeScript nearly line-for-line.** The only thing to fix:
it reads `deposit`/`riskPct` from `localStorage` directly — inject them instead.

### 2.5 MEDIUM VALUE — persistence model (P4)

`storage.js` shows the shape of what needs saving, which is exactly the P4
NEEDS-SPEC question:

```
layoutState = {
  split: "split",              // layout mode
  colors: {…},                 // candle colours
  pane1: { tf: "M1" },         // per-pane timeframe
  pane2: { tf: "M1" },
  drawings: {                  // keyed by SYMBOL, then by pane
    "EUR/USD": { 1: [...], 2: [...] }
  }
}
```

**The load-bearing decision: drawings are scoped per symbol *and* per pane.**
Switch symbol → different drawings. That's the right model and non-obvious.

Also note `saveDrawings` **serialises a whitelist of fields** rather than the
live object — the live objects hold chart-library handles (`line`, `series`)
that must not be persisted. And `restoreDrawings` explicitly tears down old
`priceLine` objects before restoring, or they leak.

Caveats: it's `localStorage`-only (fine for P4 local mode; server-side sync is
the open auth question), and it has a copy-paste bug — duplicate keys in the
`rect` branch (`storage.js:86-93`).

### 2.6 LOW VALUE — skip these

- **`IndicatorMath`** — klinecharts computes all of these. See §1.
- **`context-menu.js`** — the *feature* (right-click → edit colours, width,
  delete) is worth having in P3, but the code is imperative DOM manipulation
  against hardcoded element IDs. Rebuild as a React component.
- **`ui-tools.js`** — sets `btn.style.background` by hand to show the active
  tool. In React this is one `className` toggle.
- **`drawing-controller.js`** — the state machine (idle → drawing → dragging,
  with drag anchors) is sound, but in React this is `useState`/`useReducer`, not
  a global singleton.
- **`index.html`** — 2492 lines of markup, inline styles, and global mutable
  state (`window.layout`, `window.panesState`, `currentSymbol`). Nothing to port.

---

## 3. Architectural lessons (independent of the library)

1. **Store drawings in data space, project to pixels at render time.** Never
   store pixel coordinates.
2. **Bucket anchor times to the timeframe** before mapping to X, or drawings
   drift on TF switch.
3. **Never persist objects that hold library handles.** Serialise a whitelist.
4. **Explicitly destroy chart objects before rebuilding**, or they leak.
5. **Per-tick work must be O(1)**, not O(history).
6. **Scope user content by symbol.** Drawings on EUR/USD must not appear on BTC.
7. **A hidden series hides its price lines too** — anchor reference levels to a
   visible series (`indicators.js:573`). The kind of thing you only learn by
   hitting it.

---

## 4. Concrete proposals for the roadmap

None of these are approved steps yet — they need the maintainer's sign-off and a
ROADMAP entry before any code is written (project rule).

| Proposed | Phase | Effort | Note |
|---|---|---|---|
| Crosshair legend for active indicators | P2 follow-up | S | High value/effort ratio |
| Per-indicator colour + line width | P2 follow-up | S | |
| Reference levels (0/20/50/80/100) on oscillator panes | P2 follow-up | S | Check if klinecharts does this already |
| Multiple instances of one indicator type | P2 follow-up | M | Needs an id model; `overrideIndicator` keys by name |
| Drawing tools on klinecharts' overlay API | **P3** | L | Verify the overlay API covers the TimeMapper problem |
| Right-click context menu (colour/width/delete) | **P3** | M | Rebuild in React |
| Position tool | P3 or P5 | M | `position-tool.js` ports almost as-is |
| Persistence: per-symbol, per-pane drawings + layout | **P4** | L | `storage.js` answers the P4 NEEDS-SPEC shape |

---

## 5. Bottom line

The reference is **not a codebase to port** — it targets a different chart
library, and the two biggest files (`IndicatorMath`, `DrawingEngine`) exist
solely to fill gaps that klinecharts already fills for us.

It is, however, a **specification written in code**: it tells us which features
matter, which edge cases bite, and what the persistence model should look like.
The single most directly reusable file is `position-tool.js` (pure math). The
most valuable non-code output is §3 — seven lessons that would otherwise cost
days to rediscover.

**Specifically: our P2-S3 indicator-settings implementation should NOT be
rewritten against this reference.** It is correct as-is. The reference instead
suggests *additive* improvements (legend, colours, multiple instances), which
belong in their own roadmap steps.
