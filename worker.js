// @ts-nocheck
// Trade Analyzer relay for the Exness Trader API (read-only market data).
// Created by Nine. Runs on a free Cloudflare Worker. Keeps your keys on the server,
// signs each request (Ed25519) and gives the app simple JSON and WebSocket endpoints.
const UA = 'TradeAnalyzer/1.1 (by Nine)';
const EMPTY_HASH = '47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU';
const TFS = ['S1', 'S5', 'S15', 'M1', 'M3', 'M5', 'M10', 'M15', 'M30', 'H1', 'H2', 'H4', 'D1', 'W1', 'MN'];
const NAME = /^[A-Za-z0-9._-]{1,11}$/;
const enc = new TextEncoder();
let KEY = null, APS = {}, MAXC = {};

class Err extends Error { constructor(c, m) { super(m); this.code = c; } }
const b64u = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const hex = h => Uint8Array.from(h.match(/../g).map(x => parseInt(x, 16)));

async function getKey(env) {
  if (KEY) return KEY;
  const raw = (env.EXN_PRIVATE_KEY || '').trim();
  let der;
  if (raw.includes('BEGIN')) {
    der = Uint8Array.from(atob(raw.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  } else {
    der = new Uint8Array(48);
    der.set([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20]);
    der.set(hex(raw.slice(0, 64)), 16);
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

async function accessPoint(env, acc, force) {
  const c = APS[acc];
  if (c && !force && Date.now() - c.t < 3600e3) return c.u;
  const s = await signed(env, env.EXN_GATEWAY.replace(/\/$/, ''), `/v1/trading/access-point?account_id=${acc}`);
  const r = await fetch(s.url, { headers: s.headers });
  if (!r.ok) throw new Err(r.status, 'Gateway error: ' + (await r.text()).slice(0, 300));
  const u = (await r.json()).access_point.replace(/\/$/, '');
  APS[acc] = { u, t: Date.now() };
  return u;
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
function cached(key, ttl, fn) {
  const c = CACHE[key];
  if (c && Date.now() - c.t < ttl) return c.p;
  const p = fn();
  CACHE[key] = { p, t: Date.now() };
  p.catch(() => { if (CACHE[key] && CACHE[key].p === p) delete CACHE[key]; });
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
    } catch (e) { if (i < 2) { force = true; await sleep(800); continue; } throw e; }
    if (r.ok) return JSON.parse(txt);
    if (i < 2 && (r.status === 429 || txt.includes('REQUEST_RATE_LIMIT'))) { await sleep(2000); continue; }
    if (i < 2 && r.status >= 500) { force = true; continue; }
    throw new Err(r.status, txt.slice(0, 300));
  }
}

const findKey = (o, k) => {
  if (o && typeof o === 'object') for (const x in o) { if (x === k) return o[x]; const v = findKey(o[x], k); if (v) return v; }
  return 0;
};

async function ws(env, u, acc) {
  const inst = u.searchParams.get('instruments') || '';
  if (!NAME.test(inst)) return new Response('bad instrument', { status: 400 });
  const ap = await accessPoint(env, acc);
  const s = await signed(env, ap, `/v1/server-events/accounts/${acc}/ws/ticks`);
  const up = await fetch(s.url, { headers: { ...s.headers, Upgrade: 'websocket' } });
  const upstream = up.webSocket;
  if (!upstream) return new Response('upstream refused: ' + up.status, { status: 502 });
  const [client, server] = Object.values(new WebSocketPair());
  upstream.accept(); server.accept();
  upstream.send(JSON.stringify({ id: 'ta-' + Date.now(), subscribe: { event: 'ticks', instruments: [inst], 'send-last-ticks-on-subscribe': true } }));
  upstream.addEventListener('message', e => { try { server.send(e.data); } catch (x) {} });
  const close = () => { try { upstream.close(); } catch (x) {} try { server.close(); } catch (x) {} };
  ['close', 'error'].forEach(ev => { upstream.addEventListener(ev, close); server.addEventListener(ev, close); });
  return new Response(null, { status: 101, webSocket: client });
}

async function maxc(env, id) {
  if (!MAXC[id]) { try { MAXC[id] = +findKey(await call(env, id, `/v1/configuration/accounts/${id}/limits`), 'max_candles_per_request') || 0; } catch (e) {} }
  return MAXC[id];
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const cors = { 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*' };
    const js = (o, c = 200) => new Response(JSON.stringify(o), { status: c, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'Access-Control-Allow-Methods': 'GET' } });
    if (!env.RELAY_TOKEN || u.searchParams.get('token') !== env.RELAY_TOKEN) return js({ error: 'unauthorized' }, 401);
    try {
      const ids = (env.EXN_ACCOUNT_IDS || env.EXN_ACCOUNT_ID || '').split(',').map(x => x.trim().replace('#', '')).filter(Boolean);
      if (u.pathname === '/api/accounts') {
        const out = [];
        for (const a of ids) {
          try { const j = await cached('a:' + a, 600e3, () => call(env, a, `/v1/configuration/accounts/${a}/account`)); out.push({ id: a, demo: !!j.is_demo, name: j.account_name || '', type: j.account_type || '' }); }
          catch (e) { out.push({ id: a, demo: null }); }
        }
        return js({ accounts: out });
      }
      const id = u.searchParams.get('account') || ids[0];
      if (!ids.includes(id)) return js({ error: 'unknown account' }, 400);
      if (u.pathname === '/api/instruments') {
        return js(await cached('i:' + id, 600e3, () => call(env, id, `/v1/configuration/accounts/${id}/instruments?tradable_only=true`)));
      }
      if (u.pathname === '/api/candles') {
        const inst = u.searchParams.get('instrument') || '', tf = u.searchParams.get('timeframe') || '';
        if (!NAME.test(inst) || !TFS.includes(tf)) return js({ error: 'bad instrument or timeframe' }, 400);
        if (!MAXC[id]) { try { MAXC[id] = +findKey(await call(env, id, `/v1/configuration/accounts/${id}/limits`), 'max_candles_per_request') || 0; } catch (e) {} }
        let n = Math.max(1, parseInt(u.searchParams.get('count') || '300', 10) || 300);
        if (MAXC[id]) n = Math.min(n, MAXC[id]);
        const qs = `instrument=${inst}&price_type=bid&timeframe=${tf}&from=${encodeURIComponent(new Date().toISOString())}&count=-${n}`;
        const j = await cached(`c:${id}:${inst}:${tf}:${n}`, 4000, () => call(env, id, `/v1/market-data/accounts/${id}/candles?${qs}`));
        return js({ candles: (j.candles || []).map(c => ({ t: Date.parse(c.time), o: c.open, h: c.high, l: c.low, c: c.close, v: c.volume || 0 })) });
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
            const j = await call(env, id, `/v1/market-data/accounts/${id}/candles?instrument=${inst}&price_type=bid&timeframe=${tf}&from=${encodeURIComponent(from)}&count=-${n}`);
            const cs = (j.candles || []).slice().sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
            if (!cs.length) break;
            all = cs.concat(all);
            from = new Date(Date.parse(cs[0].time) - 1).toISOString();
            if (cs.length < n) break;
          }
          const seen = new Set();
          return { candles: all.filter(c => !seen.has(c.time) && seen.add(c.time)).map(c => ({ t: Date.parse(c.time), o: c.open, h: c.high, l: c.low, c: c.close, v: c.volume || 0 })) };
        }));
      }
      if (u.pathname === '/ws') {
        if (req.headers.get('Upgrade') !== 'websocket') return js({ error: 'websocket expected' }, 426);
        return await ws(env, u, id);
      }
      return js({ error: 'not found' }, 404);
    } catch (e) {
      return js({ error: String(e.message || e) }, e.code >= 400 ? e.code : 502);
    }
  }
};
