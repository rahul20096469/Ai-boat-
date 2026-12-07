'use strict';
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

const {
  APP_KEY, FRONTEND_ORIGIN, WA_TOKEN, WA_PHONE_ID, WA_TO,
  VERIFY_TOKEN, META_APP_SECRET, WA_TEMPLATE, PORT
} = process.env;

const GRAPH = 'https://graph.facebook.com/v20.0/';
const providers = {};   // saved API configs (kept in memory only)
const commandQueue = []; // WhatsApp commands waiting for the web app

if (!APP_KEY) console.warn('WARNING: APP_KEY is not set. All protected routes will reject requests.');
if (!FRONTEND_ORIGIN) console.warn('WARNING: FRONTEND_ORIGIN is not set. Browsers will block requests from your website.');
if (!WA_TOKEN || !WA_PHONE_ID || !WA_TO) console.warn('NOTE: WhatsApp variables are incomplete. WhatsApp messages cannot be sent yet.');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb', verify: (req, res, buf) => { req.rawBody = buf; } }));
app.use(cors({ origin: FRONTEND_ORIGIN || false, allowedHeaders: ['Content-Type', 'x-app-key'] }));

// simple rate limiter: max 120 requests per minute per IP
const hits = new Map();
app.use((req, res, next) => {
  const now = Date.now();
  const list = (hits.get(req.ip) || []).filter(t => now - t < 60000);
  list.push(now);
  hits.set(req.ip, list);
  if (list.length > 120) return res.status(429).json({ error: 'Too many requests' });
  next();
});
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some(t => now - t < 60000)) hits.delete(k); }, 60000).unref();

// app key check (timing-safe)
function auth(req, res, next) {
  const given = Buffer.from(String(req.get('x-app-key') || ''));
  const real = Buffer.from(String(APP_KEY || ''));
  if (!real.length || given.length !== real.length || !crypto.timingSafeEqual(given, real)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

async function sendWhatsApp(body) {
  if (!WA_TOKEN || !WA_PHONE_ID || !WA_TO) throw new Error('WhatsApp environment variables are missing');
  const r = await fetch(GRAPH + WA_PHONE_ID + '/messages', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + WA_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: WA_TO.replace(/\D/g, ''), ...body }),
    signal: AbortSignal.timeout(10000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || 'WhatsApp API error ' + r.status);
  return j;
}

function activeProviders(category) {
  return Object.values(providers)
    .filter(p => p.on !== false && (!category || (p.aCat || '').includes(category)))
    .sort((a, b) => (Number(a.aPri) || 1) - (Number(b.aPri) || 1));
}

// ---------- routes ----------
app.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

app.get('/status', auth, async (req, res) => {
  const label = c => activeProviders(c).length ? 'Configured (adapter not built)' : 'Not connected';
  const st = { dhan: label('Broker'), data: label('Market'), ai: label('AI'), whatsapp: 'Not configured' };
  if (WA_TOKEN && WA_PHONE_ID) {
    try {
      const r = await fetch(GRAPH + WA_PHONE_ID + '?fields=display_phone_number', {
        headers: { Authorization: 'Bearer ' + WA_TOKEN }, signal: AbortSignal.timeout(8000)
      });
      st.whatsapp = r.ok ? 'Credentials valid' : 'Credentials rejected';
    } catch (e) { st.whatsapp = 'Unreachable'; }
  }
  res.json(st);
});

app.post('/api/notify', auth, async (req, res) => {
  const text = String((req.body && req.body.text) || '').trim().slice(0, 1000);
  if (!text) return res.status(400).json({ sent: false, error: 'Empty message' });
  try {
    await sendWhatsApp({ type: 'text', text: { body: text } });
    return res.json({ sent: true });
  } catch (e) {
    if (WA_TEMPLATE) {
      try {
        await sendWhatsApp({
          type: 'template',
          template: {
            name: WA_TEMPLATE, language: { code: 'en' },
            components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\n/g, ' | ') }] }]
          }
        });
        return res.json({ sent: true, via: 'template' });
      } catch (e2) { return res.status(502).json({ sent: false, error: e2.message }); }
    }
    return res.status(502).json({ sent: false, error: e.message + ' (outside the 24-hour window Meta needs an approved template)' });
  }
});

// Meta webhook verification
app.get('/webhook', (req, res) => {
  if (req.query['hub.mode'] === 'subscribe' && VERIFY_TOKEN && req.query['hub.verify_token'] === VERIFY_TOKEN) {
    return res.status(200).send(req.query['hub.challenge']);
  }
  res.sendStatus(403);
});

// Meta webhook: incoming WhatsApp messages become commands for the web app
app.post('/webhook', (req, res) => {
  if (META_APP_SECRET) {
    const sig = 'sha256=' + crypto.createHmac('sha256', META_APP_SECRET).update(req.rawBody || '').digest('hex');
    const got = String(req.get('x-hub-signature-256') || '');
    if (got.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(sig))) return res.sendStatus(401);
  }
  res.sendStatus(200);
  const me = String(WA_TO || '').replace(/\D/g, '');
  for (const entry of (req.body && req.body.entry) || [])
    for (const change of entry.changes || [])
      for (const m of (change.value && change.value.messages) || [])
        if (me && m.from === me && m.text && m.text.body && commandQueue.length < 50) commandQueue.push(m.text.body.trim());
});

app.get('/api/commands', auth, (req, res) => res.json({ commands: commandQueue.splice(0) }));

app.get('/api/providers', auth, (req, res) => {
  res.json(Object.values(providers).map(p => ({
    name: p.id, provider: p.aProv, category: p.aCat, baseUrl: p.aBase, priority: p.aPri, enabled: p.on !== false
  })));
});

app.post('/api/providers', auth, (req, res) => {
  const b = req.body || {};
  if (!b.id) return res.status(400).json({ error: 'id required' });
  providers[String(b.id).slice(0, 80)] = b;
  res.json({ ok: true });
});

app.delete('/api/providers/:id', auth, (req, res) => {
  delete providers[req.params.id];
  res.json({ ok: true });
});

app.post('/api/test', auth, async (req, res) => {
  const p = providers[req.body && req.body.id];
  if (!p) return res.json({ message: 'Not on the backend yet. Save the API again with its secrets.' });
  if (!p.aBase) return res.json({ message: 'No base URL. An adapter for ' + p.aProv + ' is not built, so it cannot be tested.' });
  try {
    let headers = {};
    try { headers = JSON.parse(p.headers || '{}'); } catch (e) { /* ignore bad JSON */ }
    if (p.token) headers.Authorization = 'Bearer ' + p.token;
    if (p.key && !headers['x-api-key']) headers['x-api-key'] = p.key;
    const r = await fetch(p.aBase, { headers, signal: AbortSignal.timeout(8000) });
    res.json({ message: 'Server reachable (HTTP ' + r.status + '). This does NOT prove compatibility; a provider adapter is still needed.' });
  } catch (e) {
    res.json({ message: 'Failed: ' + e.message });
  }
});

// live trading is intentionally not implemented
app.all('/api/order', auth, (req, res) => res.status(403).json({ error: 'Live order execution is locked. No broker adapter has been built or tested.' }));

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(err.status || 500).json({ error: err.status === 400 ? 'Bad request' : 'Server error' });
});
process.on('unhandledRejection', e => console.error('Unhandled rejection:', e));

app.listen(PORT || 3000, () => console.log('Paper bot backend running on port ' + (PORT || 3000)));
