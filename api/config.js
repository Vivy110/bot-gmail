module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { VERCEL_TOKEN } = process.env;
  if (!VERCEL_TOKEN) {
    return res.status(500).json({ error: 'Vercel token not configured' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch (_) {}

  const { enabled, interval, recipients, subject, attachmentUrl, attachmentFilename } = body;

  if (typeof enabled !== 'boolean' && typeof interval !== 'number' &&
      typeof recipients !== 'string' && typeof subject !== 'string' &&
      typeof attachmentUrl !== 'string' && typeof attachmentFilename !== 'string') {
    return res.status(400).json({ error: 'Missing field to update' });
  }

  try {
    const token = VERCEL_TOKEN;
    const baseUrl = 'https://api.vercel.com/v9/projects/bot-gmail/env?teamId=vivy110s-projects';
    const listResp = await fetch(baseUrl, { headers: { Authorization: `Bearer ${token}` } });
    const listData = await listResp.json();

    if (listData.error) {
      return res.status(500).json({ error: listData.error.message });
    }

    const envs = listData.envs || [];
    const patchEnv = async (key, value) => {
      const e = envs.find(v => v.key === key && v.target.includes('production'));
      if (!e) return;
      const patchUrl = `https://api.vercel.com/v9/projects/bot-gmail/env/${e.id}?teamId=vivy110s-projects`;
      await fetch(patchUrl, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: String(value) })
      });
    };

    const result = { success: true };

    if (typeof enabled === 'boolean') {
      await patchEnv('BOT_ENABLED', String(enabled));
      result.enabled = enabled;
      result.message = enabled ? 'Bot diaktifkan' : 'Bot dimatikan';
    }

    if (typeof interval === 'number' && interval >= 1 && interval <= 24) {
      await patchEnv('BOT_INTERVAL_HOURS', String(interval));
      result.interval = interval;
      result.message = (result.message || '') + ' Interval ' + interval + ' jam';
    }

    if (typeof recipients === 'string' && recipients.trim()) {
      await patchEnv('RECIPIENTS', recipients.trim());
      result.recipients = recipients.trim();
    }

    if (typeof subject === 'string' && subject.trim()) {
      await patchEnv('EMAIL_SUBJECT', subject.trim());
      result.subject = subject.trim();
    }

    if (typeof attachmentUrl === 'string' && attachmentUrl.trim()) {
      await patchEnv('ATTACHMENT_URL', attachmentUrl.trim());
      result.attachmentUrl = attachmentUrl.trim();
    }

    if (typeof attachmentFilename === 'string' && attachmentFilename.trim()) {
      await patchEnv('ATTACHMENT_FILENAME', attachmentFilename.trim());
      result.attachmentFilename = attachmentFilename.trim();
    }

    // Trigger redeploy to apply env changes
    try {
      const depListResp = await fetch(
        'https://api.vercel.com/v6/deployments?teamId=vivy110s-projects&projectId=bot-gmail&limit=1&target=production',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const depData = await depListResp.json();
      const last = (depData.deployments || [])[0];
      if (last) {
        await fetch(`https://api.vercel.com/v13/deployments/${last.uid}?teamId=vivy110s-projects&forceNew=1`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` }
        });
      }
    } catch (_) {}

    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
