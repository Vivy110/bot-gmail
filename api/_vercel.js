const TOKEN = process.env.VERCEL_TOKEN;
const BASE = 'https://api.vercel.com/v9/projects/bot-gmail/env?teamId=vivy110s-projects';

let _cache = null;
let _cacheTime = 0;

async function fetchEnv() {
  const now = Date.now();
  if (_cache && (now - _cacheTime) < 5000) return _cache;

  if (!TOKEN) {
    _cache = {};
    _cacheTime = now;
    return _cache;
  }

  try {
    const resp = await fetch(BASE, { headers: { Authorization: `Bearer ${TOKEN}` } });
    const data = await resp.json();
    const map = {};
    if (data.envs) {
      for (const e of data.envs) {
        map[e.key] = e.value;
      }
    }
    // Fallback: override dengan process.env (yang sudah terisi dari build)
    // karena sensitive values ga bisa dibaca via REST API
    map.GMAIL_USER = process.env.GMAIL_USER;
    map.GMAIL_APP_PASS = process.env.GMAIL_APP_PASS;
    map.CRON_SECRET = process.env.CRON_SECRET;
    map.EMAIL_BODY_B64 = process.env.EMAIL_BODY_B64;
    map.VERCEL_TOKEN = TOKEN;

    _cache = map;
    _cacheTime = now;
    return map;
  } catch (_) {
    return process.env;
  }
}

async function patchEnv(key, value) {
  if (!TOKEN) return;
  try {
    // get all envs
    const resp = await fetch(BASE, { headers: { Authorization: `Bearer ${TOKEN}` } });
    const data = await resp.json();
    const e = (data.envs || []).find(v => v.key === key && v.target.includes('production'));
    if (!e) {
      // create
      await fetch('https://api.vercel.com/v10/projects/bot-gmail/env?teamId=vivy110s-projects', {
        method: 'POST',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value: String(value), type: 'plain', target: ['production'] })
      });
    } else {
      await fetch(`https://api.vercel.com/v9/projects/bot-gmail/env/${e.id}?teamId=vivy110s-projects`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: String(value) })
      });
    }
    _cacheTime = 0;
  } catch (_) {}
}

async function triggerRedeploy() {
  if (!TOKEN) return;
  try {
    const resp = await fetch(
      'https://api.vercel.com/v6/deployments?teamId=vivy110s-projects&projectId=bot-gmail&limit=1&target=production',
      { headers: { Authorization: `Bearer ${TOKEN}` } }
    );
    const data = await resp.json();
    const dep = (data.deployments || [])[0];
    if (dep) {
      await fetch(`https://api.vercel.com/v13/deployments/${dep.uid}?teamId=vivy110s-projects&forceNew=1`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${TOKEN}` }
      });
    }
  } catch (_) {}
}

module.exports = { fetchEnv, patchEnv, triggerRedeploy };
