// @ts-nocheck
// Trade Analyzer relay for the Exness Trader API (read-only market data). v1.8
// Created by Nine. Runs on a free Cloudflare Worker. Keeps your keys on the server,
// signs each request (Ed25519) and gives the app simple JSON and WebSocket endpoints.
// Follows the official spec: https://www.exness-api.com/openapi/trading.public.yaml
const UA = 'TradeAnalyzer/1.2 (by Nine)';
const EMPTY_HASH = '47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU';
const TFS = ['S1', 'S5', 'S15', 'M1', 'M3', 'M5', 'M10', 'M15', 'M30', 'H1', 'H2', 'H4', 'D1', 'W1', 'MN'];
const NAME = /^[A-Za-z0-9._-]{1,11}$/;
const APP_PROTO = 'ta.v1';           // WebSocket subprotocol the app asks for
const enc = new TextEncoder();
let KEY = null, APS = {}, MAXC = {}, AUTH_UNTIL = 0;

class Err extends Error { constructor(c, m) { super(m); this.code = c; } }
const b64u = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const hex = h => Uint8Array.from(h.match(/../g).map(x => parseInt(x, 16)));

async function getKey(env) {
  if (KEY) return KEY;
  const raw = (env.EXN_PRIVATE_KEY || '').trim();
  if (!raw) throw new Err(500, 'EXN_PRIVATE_KEY is missing');
  let der;
  if (raw.includes('BEGIN')) {
    der = Uint8Array.from(atob(raw.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  } else {
    if (!/^[0-9a-fA-F]{64}([0-9a-fA-F]{64})?$/.test(raw)) throw new Err(500, 'EXN_PRIVATE_KEY must be 128 hex characters or a PEM');
    der = new Uint8Array(48);
    der.set([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20]);
    der.set(hex(raw.slice(0, 64)), 16);   // Exness format: 32-byte seed followed by the 32-byte public key
  }
  KEY = await crypto.subtle.importKey('pkcs8', der, { name: 'Ed25519' }, false, ['sign']);
  return KEY;
}

async function signed(env, base, path) {
  const ts = Date.now();
  const data = enc.encode(JSON.stringify({
    api_key: env.EXN_API_KEY, idempotency_key: '', timestamp: ts, sign_version: 1,
    method: 'GET', path, body_hash: EMPTY_HASH
  }));
  const sig = await crypto.subtle.sign('Ed25519', await getKey(env), data);
  return {
    url: base + path,
    headers: {
      'User-Agent': UA, 'EXN-API-KEY': env.EXN_API_KEY, 'EXN-IDEMPOTENCY-KEY': '',
      'EXN-TIMESTAMP': String(ts), 'EXN-SIGN-VERSION': '1', 'EXN-DATA': b64u(data), 'EXN-SIGN': b64u(sig)
    }
  };
}

const gateway = env => {
  const g = (env.EXN_GATEWAY || '').trim().replace(/\/$/, '');
  if (!g) throw new Err(500, 'EXN_GATEWAY is missing');
  return /^https?:\/\//.test(g) ? g : 'https://' + g;
};

// The access point is the address the gateway gives for an account. Asking for it counts against
// the Exness *authentication* limit (AUTH_RATE_LIMIT), so it is cached for hours, shared by requests
// in flight, refreshed at most once a minute, and never asked for while Exness says to wait.
const rateErr = (until) => Object.assign(new Err(429, `RATE_LIMIT: Exness asked to wait until ${new Date(until).toISOString()}`), { until });
function retryAfter(txt) {
  try { const j = JSON.parse(txt); const t = Date.parse(j.retry_after || ''); if (t) return t; } catch (e) {}
  return Date.now() + 60e3;
}
async function accessPoint(env, acc, force) {
  const c = APS[acc];
  if (c && c.p) return c.p;
  if (c && c.u && (!force || Date.now() - c.t < 60e3) && Date.now() - c.t < 6 * 3600e3) return c.u;
  if (Date.now() < AUTH_UNTIL) { if (c && c.u) return c.u; throw rateErr(AUTH_UNTIL); }
  const p = (async () => {
    for (let i = 0; i < 2; i++) {
      const s = await signed(env, gateway(env), `/v1/trading/access-point?account_id=${acc}`);
      const r = await fetch(s.url, { headers: s.headers });
      const txt = await r.text();
      if (r.ok) return JSON.parse(txt).access_point.replace(/\/$/, '');
      if (r.status === 429 || txt.includes('RATE_LIMIT')) {
        const until = retryAfter(txt);
        if (i === 0 && until - Date.now() <= 8e3) { await sleep(Math.max(500, until - Date.now() + 300)); continue; }
        AUTH_UNTIL = until; throw rateErr(until);
      }
      throw new Err(r.status, 'Gateway: ' + txt.slice(0, 300));
    }
    AUTH_UNTIL = Date.now() + 60e3; throw rateErr(AUTH_UNTIL);
  })();
  APS[acc] = { ...(c || {}), p };
  try { const u = await p; APS[acc] = { u, t: Date.now() }; return u; }
  catch (e) { if (c && c.u) { APS[acc] = { u: c.u, t: c.t }; if (e.code === 429) return c.u; } else delete APS[acc]; throw e; }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
let chain = Promise.resolve();
// one request at a time, with a short gap, to stay under the Exness rate limit
function throttled(fn) {
  const p = chain.then(async () => { const r = await fn(); await sleep(300); return r; });
  chain = p.catch(() => {});
  return p;
}
const CACHE = {};
// Short cache shared by requests in flight. If Exness refuses (limit or error), the last good answer
// (up to 30 minutes old) is served instead of an error, and Exness is not asked again for 15 s.
// US stocks (Twelve Data). Read-only prices for the app's stock list; the key stays in the TD_API_KEY secret.
// Calls are spaced to fit the plan (TD_PER_MIN, default 8 a minute, the free plan) and cached per candle.
const TD_TF = { '15m': ['15min', 9e5], '1h': ['1h', 36e5], '4h': ['4h', 144e5], '1d': ['1day', 864e5] };
const STOCK = /^[A-Z][A-Z0-9.\-]{0,9}$/;
let TD_NEXT = 0;
async function tdSeries(env, sym, tf, n) {
  const now = Date.now(), at = Math.max(now, TD_NEXT), wait = at - now;
  if (wait > 25e3) throw Object.assign(new Err(429, 'RATE_LIMIT: stock data is busy, try again shortly'), { until: at });
  TD_NEXT = at + 60e3 / Math.max(1, +env.TD_PER_MIN || 8);
  if (wait) await new Promise(r => setTimeout(r, wait));
  const q = new URLSearchParams({ symbol: sym, interval: TD_TF[tf][0], outputsize: String(n), timezone: 'UTC', apikey: env.TD_API_KEY });
  const r = await fetch('https://api.twelvedata.com/time_series?' + q, { headers: { 'User-Agent': UA } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.status === 'error') {
    const c = +j.code || r.status;
    const e = new Err(c === 429 ? 429 : c === 400 || c === 404 ? 404 : 502, 'Twelve Data: ' + String(j.message || r.status).slice(0, 200));
    if (c === 429) { e.until = Date.now() + 61e3; TD_NEXT = Math.max(TD_NEXT, e.until); }
    throw e;
  }
  const day = TD_TF[tf][1] >= 864e5;
  return (j.values || []).map(x => ({
    t: Date.parse(day ? String(x.datetime).slice(0, 10) + 'T00:00:00Z' : String(x.datetime).replace(' ', 'T') + 'Z'),
    o: +x.open, h: +x.high, l: +x.low, c: +x.close, v: +x.volume || 0
  })).filter(x => isFinite(x.t) && x.c > 0 && x.h >= x.l).sort((a, b) => a.t - b.t);
}

function cached(key, ttl, fn, stale = 30 * 60e3) {
  const c = CACHE[key];
  if (c && Date.now() - c.t < ttl) return c.p;
  const p = fn().then(v => { CACHE[key] = { p: Promise.resolve(v), t: Date.now(), v, vt: Date.now() }; return v; },
    e => {
      const o = CACHE[key];
      if (o && o.v !== undefined && Date.now() - o.vt < stale) { CACHE[key] = { ...o, p: Promise.resolve(o.v), t: Date.now() - ttl + 15e3 }; return o.v; }
      if (CACHE[key] && CACHE[key].p === p) delete CACHE[key];
      throw e;
    });
  CACHE[key] = { ...(c || {}), p, t: Date.now() };
  return p;
}

async function call(env, acc, path) {
  let force = false;
  for (let i = 0; i < 3; i++) {
    let r, txt;
    try {
      const s = await signed(env, await accessPoint(env, acc, force), path);
      r = await throttled(() => fetch(s.url, { headers: s.headers }));
      txt = await r.text();
    } catch (e) { if (e instanceof Err) throw e; if (i < 2) { force = true; await sleep(800); continue; } throw e; }
    if (r.ok) return JSON.parse(txt);
    if (r.status === 429 || txt.includes('RATE_LIMIT')) {
      const until = retryAfter(txt), wait = until - Date.now();
      if (i < 2 && wait <= 10e3) { await sleep(Math.max(1000, wait + 300)); continue; }
      throw rateErr(until);
    }
    if (i < 2 && (r.status === 401 || r.status === 403 || r.status === 421)) { force = true; continue; }
    if (i < 2 && r.status >= 500) { await sleep(800); continue; }
    throw new Err(r.status, txt.slice(0, 300));
  }
}

const findKey = (o, k) => {
  if (o && typeof o === 'object') for (const x in o) { if (x === k) return o[x]; const v = findKey(o[x], k); if (v) return v; }
  return 0;
};
async function maxc(env, id) {
  if (!MAXC[id]) { try { MAXC[id] = +findKey(await call(env, id, `/v1/configuration/accounts/${id}/limits`), 'max_candles_per_request') || 0; } catch (e) {} }
  return MAXC[id];
}

// Candles are requested with price_type=both: OHLC is the bid side (what the charts show) and
// `s` is the real spread at the candle open (ask - bid), used by the app's backtest.
const mapC = c => c.bid
  ? { t: Date.parse(c.time), o: c.bid.open, h: c.bid.high, l: c.bid.low, c: c.bid.close, v: c.volume || 0, s: c.ask ? Math.max(0, c.ask.open - c.bid.open) : undefined }
  : { t: Date.parse(c.time), o: c.open, h: c.high, l: c.low, c: c.close, v: c.volume || 0 };
let BOTH = true;
async function candles(env, id, inst, tf, from, count) {
  const q = pt => `/v1/market-data/accounts/${id}/candles?instrument=${inst}&price_type=${pt}&timeframe=${tf}&from=${encodeURIComponent(from)}&count=${count}`;
  if (BOTH) {
    try { return (await call(env, id, q('both'))).candles || []; }
    catch (e) { if (!String(e.message).includes('PRICE_TYPE')) throw e; BOTH = false; }
  }
  return (await call(env, id, q('bid'))).candles || [];
}

async function ws(env, u, acc, proto) {
  const inst = u.searchParams.get('instruments') || '';
  if (!NAME.test(inst)) return new Response('bad instrument', { status: 400 });
  const ap = await accessPoint(env, acc);
  const path = `/v1/server-events/accounts/${acc}/ws/ticks`;
  const s = await signed(env, ap, path);
  // The official examples open this socket with the `exness-ws-protocol` subprotocol.
  const up = await fetch(s.url, { headers: { ...s.headers, Upgrade: 'websocket', 'Sec-WebSocket-Protocol': 'exness-ws-protocol' } });
  const upstream = up.webSocket;
  if (!upstream) return new Response('upstream refused: ' + up.status, { status: 502 });
  const [client, server] = Object.values(new WebSocketPair());
  upstream.accept(); server.accept();
  upstream.send(JSON.stringify({ id: 'ta-' + Date.now(), subscribe: { event: 'ticks', instruments: [inst], 'send-last-ticks-on-subscribe': true } }));
  upstream.addEventListener('message', e => { try { server.send(e.data); } catch (x) {} });
  const close = () => { try { upstream.close(); } catch (x) {} try { server.close(); } catch (x) {} };
  ['close', 'error'].forEach(ev => { upstream.addEventListener(ev, close); server.addEventListener(ev, close); });
  return new Response(null, { status: 101, webSocket: client, headers: proto ? { 'Sec-WebSocket-Protocol': APP_PROTO } : {} });
}

// Constant-time comparison so the password cannot be guessed from response times.
function same(a, b) {
  a = enc.encode(a || ''); b = enc.encode(b || '');
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a[i] || 0) ^ (b[i] || 0);
  return d === 0;
}
// The app sends the password in a header (REST) or as a WebSocket subprotocol, so it never
// appears in URLs or logs. ?token= still works for older app versions.
function tokenOf(req, u) {
  const h = req.headers.get('Authorization') || '';
  if (h.startsWith('Bearer ')) return { t: h.slice(7) };
  const p = (req.headers.get('Sec-WebSocket-Protocol') || '').split(',').map(x => x.trim());
  const k = p.find(x => x.startsWith('tok.'));
  if (k && p.includes(APP_PROTO)) return { t: k.slice(4), proto: true };
  return { t: u.searchParams.get('token') || '' };
}
function corsFor(req, env) {
  const list = (env.ALLOWED_ORIGIN || '*').split(',').map(x => x.trim()).filter(Boolean);
  const o = req.headers.get('Origin') || '';
  const allow = list.includes('*') ? '*' : list.includes(o) ? o : list[0];
  return { 'Access-Control-Allow-Origin': allow, 'Access-Control-Allow-Headers': 'Authorization', 'Access-Control-Allow-Methods': 'GET', Vary: 'Origin' };
}

// Step-by-step check used by the app's "Test connection" button.
async function health(env, ids) {
  const steps = [];
  const add = (id, ok, info) => steps.push({ id, ok, info: info ? String(info).slice(0, 240) : '' });
  const miss = ['EXN_API_KEY', 'EXN_PRIVATE_KEY', 'EXN_GATEWAY', 'RELAY_TOKEN'].filter(k => !env[k]);
  if (!ids.length) miss.push('EXN_ACCOUNT_IDS');
  add('vars', !miss.length, miss.join(', '));
  if (miss.length) return steps;
  try { await getKey(env); add('key', true); } catch (e) { add('key', false, e.message); return steps; }
  for (const a of ids) {
    try { await accessPoint(env, a, true); add('gateway', true, a); }
    catch (e) { add('gateway', false, `${a}: ${e.message}`); continue; }
    try { const j = await call(env, a, `/v1/configuration/accounts/${a}/account`); add('account', true, `${a} ${j.is_demo ? 'demo' : 'real'} ${j.account_type || ''}`); }
    catch (e) { add('account', false, `${a}: ${e.message}`); continue; }
    try { const j = await call(env, a, `/v1/configuration/accounts/${a}/instruments?tradable_only=true`); add('instruments', true, `${a}: ${(j.instruments || []).length}`); }
    catch (e) { add('instruments', false, `${a}: ${e.message}`); }
  }
  return steps;
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const cors = corsFor(req, env);
    const js = (o, c = 200) => new Response(JSON.stringify(o), { status: c, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const tk = tokenOf(req, u);
    if (!env.RELAY_TOKEN || !same(tk.t, env.RELAY_TOKEN)) return js({ error: 'unauthorized' }, 401);
    try {
      const ids = (env.EXN_ACCOUNT_IDS || env.EXN_ACCOUNT_ID || '').split(',').map(x => x.trim().replace('#', '')).filter(Boolean);
      if (u.pathname === '/api/health') return js({ version: '1.8', stocks: !!env.TD_API_KEY, steps: await health(env, ids) });
      // this week's high-impact economic news (Forex Factory's public export), for the app's news filter; cached for an hour
      if (u.pathname === '/api/calendar') {
        const ev = await cached('cal', 3600e3, async () => {
          const r = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', { headers: { 'User-Agent': UA } });
          if (!r.ok) throw new Err(502, 'calendar http ' + r.status);
          const j = await r.json().catch(() => []);
          return (Array.isArray(j) ? j : []).filter(x => x && x.impact === 'High')
            .map(x => ({ t: Date.parse(x.date), c: String(x.country || '').slice(0, 4), title: String(x.title || '').slice(0, 80) }))
            .filter(x => isFinite(x.t));
        }, 24 * 3600e3);
        return js({ events: ev });
      }
      // US stock candles: /api/stocks?symbol=AAPL&interval=1h&bars=300 (intervals 15m, 1h, 4h, 1d)
      if (u.pathname === '/api/stocks') {
        if (!env.TD_API_KEY) return js({ error: 'TD_API_KEY is missing on the relay', setup: true }, 501);
        const sym = (u.searchParams.get('symbol') || '').toUpperCase().replace(/\.US$/, ''), tf = u.searchParams.get('interval') || '';
        if (!STOCK.test(sym) || !TD_TF[tf]) return js({ error: 'bad symbol or interval' }, 400);
        const n = Math.min(5000, Math.max(30, parseInt(u.searchParams.get('bars') || '300', 10) || 300));
        const want = n <= 300 ? 300 : n <= 1500 ? 1500 : 5000;             // a few sizes, so requests share the cache
        const unit = TD_TF[tf][1] >= 864e5 ? 3600e3 : Math.min(TD_TF[tf][1], 1800e3);
        const slot = Math.floor((Date.now() - 45e3) / unit);             // short requests refresh after each candle close (+45 s)
        const key = `s:${sym}:${tf}:${want}` + (want > 300 ? '' : ':' + slot);
        if (Object.keys(CACHE).length > 600) for (const k of Object.keys(CACHE)) if (k.startsWith('s:') && Date.now() - CACHE[k].t > 3 * 3600e3) delete CACHE[k];
        const cs = await cached(key, want > 300 ? 6 * 3600e3 : 24 * 3600e3, () => tdSeries(env, sym, tf, want), 6 * 3600e3);
        return js({ symbol: sym, candles: cs.slice(-n) });
      }
      // Public futures statistics (crowd positioning), read-only. Only these two Binance endpoints are allowed.
      if (u.pathname === '/api/fut') {
        const path = u.searchParams.get('path') || '';
        if (!/^\/futures\/data\/(globalLongShortAccountRatio|openInterestHist)\?symbol=[A-Z0-9]{2,20}&period=1d&limit=\d{1,3}$/.test(path)) return js({ error: 'path not allowed' }, 400);
        const data = await cached('f:' + path, 600e3, async () => {
          const r = await fetch('https://fapi.binance.com' + path);
          if (!r.ok) { const e = new Error('binance futures ' + r.status); e.code = 502; throw e; }
          return r.json();
        });
        return js({ data });
      }
      if (u.pathname === '/api/accounts') {
        const out = [];
        for (const a of ids) {
          try { const j = await cached('a:' + a, 600e3, () => call(env, a, `/v1/configuration/accounts/${a}/account`)); out.push({ id: a, demo: !!j.is_demo, name: j.account_name || '', type: j.account_type || '' }); }
          catch (e) { out.push({ id: a, demo: null, error: String(e.message || e).slice(0, 200) }); }
        }
        return js({ accounts: out });
      }
      const id = u.searchParams.get('account') || ids[0];
      if (!ids.includes(id)) return js({ error: 'unknown account' }, 400);
      if (u.pathname === '/api/instruments') {
        return js(await cached('i:' + id, 600e3, () => call(env, id, `/v1/configuration/accounts/${id}/instruments?tradable_only=true`)));
      }
      // Contract size, minimum lot and lot step of one instrument (for position sizing in lots). Read-only.
      if (u.pathname === '/api/conditions') {
        const inst = u.searchParams.get('instrument') || '';
        if (!NAME.test(inst)) return js({ error: 'bad instrument' }, 400);
        const c = await cached(`k:${id}:${inst}`, 24 * 3600e3, () => call(env, id, `/v1/configuration/accounts/${id}/instruments/${encodeURIComponent(inst)}/conditions`));
        const pick = ['instrument', 'category', 'base_currency', 'quote_currency', 'margin_currency', 'contract_size', 'volume_min', 'volume_max', 'volume_step', 'swap_long', 'swap_short', 'point_digits'];
        return js(Object.fromEntries(pick.filter(k => c[k] != null).map(k => [k, c[k]])));
      }
      if (u.pathname === '/api/candles') {
        const inst = u.searchParams.get('instrument') || '', tf = u.searchParams.get('timeframe') || '';
        if (!NAME.test(inst) || !TFS.includes(tf)) return js({ error: 'bad instrument or timeframe' }, 400);
        let n = Math.max(1, parseInt(u.searchParams.get('count') || '300', 10) || 300);
        const mx = await maxc(env, id); if (mx) n = Math.min(n, mx);
        const cs = await cached(`c:${id}:${inst}:${tf}:${n}`, 8000, () => candles(env, id, inst, tf, new Date().toISOString(), -n));
        return js({ candles: cs.map(mapC) });
      }
      if (u.pathname === '/api/history') {
        const inst = u.searchParams.get('instrument') || '', tf = u.searchParams.get('timeframe') || '';
        if (!NAME.test(inst) || !TFS.includes(tf)) return js({ error: 'bad instrument or timeframe' }, 400);
        const want = Math.min(10000, parseInt(u.searchParams.get('bars') || '3000', 10) || 3000);
        return js(await cached(`h:${id}:${inst}:${tf}:${want}`, 60e3, async () => {
          const per = (await maxc(env, id)) || 500;
          let from = new Date().toISOString(), all = [];
          for (let p = 0; p < 25 && all.length < want; p++) {
            const n = Math.min(per, want - all.length);
            const cs = (await candles(env, id, inst, tf, from, -n)).slice().sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
            if (!cs.length) break;
            all = cs.concat(all);
            from = new Date(Date.parse(cs[0].time) - 1).toISOString();
            if (cs.length < n) break;
          }
          const seen = new Set();
          return { candles: all.filter(c => !seen.has(c.time) && seen.add(c.time)).map(mapC) };
        }));
      }
      if (u.pathname === '/ws') {
        if (req.headers.get('Upgrade') !== 'websocket') return js({ error: 'websocket expected' }, 426);
        return await ws(env, u, id, tk.proto);
      }
      return js({ error: 'not found' }, 404);
    } catch (e) {
      const m = String(e.message || e);
      if (e.code === 429) return js({ error: m, rate_limit: true, retry_after: e.until || AUTH_UNTIL || Date.now() + 30e3 }, 429);
      return js({ error: m }, e.code >= 400 ? e.code : 502);
    }
  }
};
