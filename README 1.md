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
| `ALLOWED_ORIGIN` | your app address, for example `https://yourname.github.io` |

Never commit these values to GitHub and never paste them in chats.
