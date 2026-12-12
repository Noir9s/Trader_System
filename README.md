# Trade Analyzer

**Version 1.3** · Created by **Nine**

A personal chart analysis app. It loads the tradable assets straight from the exchange, shows a live candlestick chart (REST + WebSocket), and reads several timeframes at once. A buy or sell signal is only confirmed after several consecutive readings point in the same direction.

## Features

- Asset list pulled from the exchange API (only open, tradable assets, exact names) with search
- Live candlestick chart with volume, EMA 9/21/50, crosshair and zoom
- Multi-timeframe analysis (EMA, MACD, RSI) with a confirmation counter
- Suggested stop and target based on ATR
- Backtest tab: replays the rules on up to 5000 past candles, with spread cost, a 70% training / 30% unseen test split, win rate, profit factor and drawdown
- Languages: English (default), Portuguese (Brazil), Spanish, Japanese
- Installable on a phone (PWA); everything is stored only in the browser

## Run it

Open `index.html` in a browser, or publish it with GitHub Pages (Settings > Pages > Deploy from branch > `main` / root).

## Install on a phone

- Android (Chrome): open the page, menu, **Install app**.
- iPhone (Safari): Share, **Add to Home Screen**.

## Exchange / API

Default: Binance spot (`https://api.binance.com` and `wss://stream.binance.com:9443`). Both addresses can be changed in Settings. No key is needed for market data. If you add one, use a read-only key. API keys are stored only in your browser and are never part of this repository.

## Exness (forex, gold)

Exness signs every request with a private key, so the app talks to a small free relay (Cloudflare Worker) that holds your read-only key. See `relay/README.md`. In Settings choose Data source: Exness and enter the relay address and password.

## Disclaimer

This app shows signals and does not place orders. Nothing here is financial advice and no signal guarantees a result. Test on a demo account and always use a stop.

## License

MIT, see `LICENSE`. Copyright (c) 2026 Nine.
