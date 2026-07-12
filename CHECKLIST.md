# Smart Trade Terminal — Checklist

> **Live progress tracker.** Mirrors the step IDs in `ROADMAP.md` exactly. Update after every completed step. Descriptions, goals, tools and clarification notes live in `ROADMAP.md` — this file is for tracking only.

## Legend
`[x]` done · `[~]` in progress · `[ ]` planned · ⚠️ blocked on a NEEDS-SPEC item (see `ROADMAP.md`)

- **Phase 1 nearly complete.** Data contract + candle engine + Binance pipeline done; hygiene & hardening done.
- **P2-S3 done** — Indicator parameters are configurable from the UI (gear button per active indicator; MA/EMA/VOL take a variable number of lines, BOLL/MACD/KDJ/OBV have fixed slots). Functionally verified; the form's visual design is rough and is tracked as P2-S4.
- **Next:** P2-S4 (UI polish, NEEDS-SPEC), then P2-S5 (legend/colour/width/reference-levels), P2-S6 (multiple instances). P2-S2 (range bars) stays deferred.

## P0 — Foundation
- [x] P0-S1 — GitHub repo created (empty, public)
- [x] P0-S2 — Project docs authored (CLAUDE.md, ROADMAP.md, CHECKLIST.md)
- [x] P0-S3 — Local repo init + remote + first commit & push (docs, .gitignore, .env.example, README)
- [x] P0-S4 — Base tooling on VPS (Node 22 + pnpm, uv; Docker & Claude Code already present)
- [x] P0-S5 — Secret-leak prevention (enable GitHub push protection; gitleaks pre-commit hook; .env.example)
- [x] P0-S6 — Monorepo structure (frontend/, backend/, shared/)
- [x] P0-S7 — Backend skeleton (FastAPI + /health + test)
- [x] P0-S8 — Frontend skeleton (Vite + React + TS + klinecharts)
- [x] P0-S9 — docker-compose (local dev)
- [x] P0-S10 — CI gates + gitleaks scan + branch protection on main
- [x] P0-S11 — Claude Code wired + one trial module through the loop
- [x] P0-S10a — Add frontend ESLint gate to CI (`pnpm lint`)

## P1 — Data layer & candle engine
- [x] P1-S1 — DataSource interface + Tick/Candle types (provider-neutral; fake source)
- [x] P1-S2 — Port pure candle engine (per-symbol; source split H1→ready; seamless seam; nuance tests)
- [ ] P1-S3 — FXCM adapter = isolated ForexConnect feeder (Py3.7, from server.py) + 3.12 client behind DataSource (runs after P1-S7)
- [x] P1-S4 — Binance adapter (crypto, public REST + WebSocket) — runs first
- [x] P1-S5 — REST /candles + history (+ OpenAPI export)
- [x] P1-S6 — WebSocket live stream
- [x] P1-S7 — Frontend ChartEngine wrapper + timeframe switching (+ tsconfig strict:true)
- [x] P1-S4a — Add .dockerignore (deferred hygiene; non-blocking)
- [x] P1-S4b — Binance adapter hardening: reconnect + rate-limit (deferred; non-blocking)

## P2 — Indicators & chart features
- [x] P2-S1 — Standard indicators UI (MA, EMA, MACD, BOLL, KDJ, VOL, OBV) — frontend only
- [ ] P2-S2 — Range bars (engine + frontend) — DEFERRED, revisit later; NEEDS-SPEC
- [x] P2-S3 — Indicator parameter configuration (periods for MA/EMA/BOLL etc.) — frontend only
- [ ] P2-S4 — UI polish pass (settings form layout, top bar, chart theme) ⚠️ NEEDS-SPEC
- [ ] P2-S5 — Indicator follow-up features (legend, colour/width, reference levels)
- [ ] P2-S6 — Multiple instances of one indicator type

## P3 — Drawing tools & custom indicators
- [ ] P3-S1 — Evaluate overlay API vs forks; confirm TF-switch coordinate handling ⚠️ NEEDS-SPEC (resolved by this step)
- [ ] P3-S2 — Core drawing tools (trend line, rectangle, horizontal line, price alert)
- [ ] P3-S3 — Right-click context menu
- [ ] P3-S4 — Position tool

## P4 — Multi-window layouts & persistence ⚠️
- [ ] P4 — depends on auth decision (steps detailed when reached)

## P5 — Backtesting ⚠️
- [ ] P5 — VectorBT boundary, result schema, port old engines? (steps detailed when reached)

## P6 — Economic calendar & trading journal ⚠️
- [ ] P6 — calendar provider, journal data model (steps detailed when reached)

## P7 — Bots / strategies ⚠️
- [ ] P7 — authoring model, execution scope (steps detailed when reached)

## Cross-cutting decisions (see ROADMAP §7)
- [ ] Auth / accounts + database — before P4/P6
- [ ] TradingView Advanced Charts premium layer — after P2/P3
- [ ] Deployment topology (dev/prod, reverse proxy, SSL) — before first deploy
