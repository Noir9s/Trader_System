# Exness relay (Cloudflare Worker)

Small free server that sits between the Trade Analyzer app and the Exness Trader API.
It holds your **read-only** API key, signs every request (Ed25519) and returns candles,
the instrument list and live ticks to the app.

## Variables (Workers > your worker > Settings > Variables and Secrets, type **Secret**)

| Name | Value |
| --- | --- |
| `EXN_API_KEY` | your read-only API key identifier (starts with `exnsk-`) |
| `EXN_PRIVATE_KEY` | your private signing key (128 hex characters, or the PEM text if you generated your own) |
| `EXN_ACCOUNT_IDS` | your account numbers separated by commas, without `#`, for example `111111,222222` (demo and real). `EXN_ACCOUNT_ID` with a single number also works |
| `EXN_GATEWAY` | the Gateway host from the DNS widget in Exness API management, with `https://` |
| `RELAY_TOKEN` | a long password you invent; the app sends it to use the relay |
| `ALLOWED_ORIGIN` | where the app opens from: `null` for `index.html` opened from disk, your site address (for example `https://yourname.github.io`), or both separated by commas |

Never commit these values to GitHub and never paste them in chats.

Step-by-step guide in Portuguese: `COMO-CONFIGURAR.md`.

## Version 1.8

- `GET /api/calendar`: this week's high-impact economic news (Forex Factory's public weekly export), cached for an hour,
  for the app's news filter. No key needed.

## Version 1.7

The app stopped using `/api/stocks` in version 4.8; the endpoint stays for older app versions and the `TD_API_KEY` secret can be deleted.

- `GET /api/stocks?symbol=AAPL&interval=1h&bars=300`: US stock candles from Twelve Data (intervals 15m, 1h, 4h, 1d), for the
  app's stock signals (XTB and Exness). Needs the `TD_API_KEY` secret. Calls are spaced to the plan's limit and cached per candle;
  when the limit is reached the relay answers 429 with `retry_after`, and on errors it serves the last good data.
- `/api/health` reports `stocks: true` when the key is set.

## Versions 1.3 to 1.6

- 1.6: `/api/conditions` (contract size, lot step and minimum per instrument) for the app's lot sizes; access-point dedupe.
- 1.4 and 1.5: cache with stale data on errors and pauses that respect Exness's `AUTH_RATE_LIMIT`; `/api/fut` for Binance futures data.

## Version 1.2

- Live ticks: the upstream WebSocket now uses the `exness-ws-protocol` subprotocol, as in the official examples.
- Candles are requested with `price_type=both`: OHLC is the bid side and `s` is the real spread at the candle open, used by the app's backtest.
- The app sends the password in the `Authorization` header (REST) or as a WebSocket subprotocol, so it no longer appears in URLs or logs. `?token=` still works for older app versions. Password comparison is constant-time.
- `GET /api/health` checks each step (secrets, key, Gateway, account, instruments) for the app's "Test connection" button.
- `ALLOWED_ORIGIN` accepts a comma-separated list, including `null` for a file opened from disk.
