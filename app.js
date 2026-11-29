const express = require('express');
const crypto = require('crypto');

const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode(n = 6) {
  let s = '';
  for (const b of crypto.randomBytes(n)) s += ALPHABET[b % ALPHABET.length];
  return s;
}
function validUrl(u) {
  if (typeof u !== 'string' || u.length > 2000) return false;
  try { const p = new URL(u); return p.protocol === 'http:' || p.protocol === 'https:'; } catch { return false; }
}

function createApp() {
  const app = express();
  app.set('trust proxy', true);
  const links = new Map();
  app.use(express.json({ limit: '5kb' }));

  app.get('/', (req, res) => res.type('html').send(PAGE));

  app.post('/api/shorten', (req, res) => {
    const { url, alias } = req.body || {};
    if (!validUrl(url)) return res.status(400).json({ error: 'url must be a valid http or https URL' });
    let code = alias;
    if (code !== undefined) {
      if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{3,30}$/.test(code)) return res.status(400).json({ error: 'alias must be 3-30 letters, numbers, - or _' });
      if (links.has(code)) return res.status(409).json({ error: 'alias already taken' });
    } else {
      do { code = makeCode(); } while (links.has(code));
    }
    links.set(code, { url, clicks: 0, created: new Date().toISOString() });
    res.status(201).json({ code, url, short: `${req.protocol}://${req.get('host')}/${code}` });
  });

  app.get('/api/links/:code', (req, res) => {
    const l = links.get(req.params.code);
    if (!l) return res.status(404).json({ error: 'not found' });
    res.json({ code: req.params.code, ...l });
  });

  app.get('/:code', (req, res) => {
    const l = links.get(req.params.code);
    if (!l) return res.status(404).type('text').send('Short link not found');
    l.clicks++;
    res.redirect(302, l.url);
  });

  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    res.status(500).json({ error: 'Server error' });
  });
  return app;
}

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>URL Shortener (demo)</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f172a;font-family:system-ui,sans-serif;color:#e2e8f0;padding:16px}.c{background:#1e293b;border-radius:20px;padding:28px;width:100%;max-width:520px}h1{margin:0 0 4px}small{background:#334155;padding:2px 10px;border-radius:99px;font-size:.5em;vertical-align:middle}p{color:#94a3b8}input{width:100%;padding:12px;margin:6px 0;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;font:inherit}button{width:100%;padding:12px;margin-top:6px;border:0;border-radius:10px;background:#14b8a6;color:#04201c;font-weight:700;cursor:pointer;font:inherit}#r{margin-top:14px;word-break:break-all}a{color:#5eead4}.e{color:#fca5a5}</style></head><body><div class="c"><h1>Short links <small>demo</small></h1><p>Paste a long URL. Links live in server memory and reset on restart.</p>
<input id="u" placeholder="https://example.com/very/long/link"><input id="a" placeholder="Custom alias (optional)"><button id="b">Shorten</button><div id="r"></div></div>
<script>document.getElementById('b').onclick=async function(){var r=document.getElementById('r');r.textContent='...';var body={url:document.getElementById('u').value.trim()},al=document.getElementById('a').value.trim();if(al)body.alias=al;
try{var x=await fetch('/api/shorten',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),j=await x.json();r.textContent='';if(!x.ok){r.className='e';r.textContent=j.error;return}r.className='';var a=document.createElement('a');a.href=j.short;a.textContent=j.short;r.appendChild(a)}catch(e){r.className='e';r.textContent='Network error'}}</script></body></html>`;

module.exports = createApp;
