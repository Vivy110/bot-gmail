const { patchEnv, triggerRedeploy } = require('./_vercel');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch (_) {}

  const { enabled, interval, recipients, subject, attachmentUrl, attachmentFilename } = body;
  const result = { success: true };

  try {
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
      result.message = (result.message || '') + ' Penerima diperbarui';
    }

    if (typeof subject === 'string' && subject.trim()) {
      await patchEnv('EMAIL_SUBJECT', subject.trim());
      result.subject = subject.trim();
      result.message = (result.message || '') + ' Subject diperbarui';
    }

    if (typeof attachmentUrl === 'string' && attachmentUrl.trim()) {
      await patchEnv('ATTACHMENT_URL', attachmentUrl.trim());
      result.attachmentUrl = attachmentUrl.trim();
      if (typeof attachmentFilename === 'string' && attachmentFilename.trim()) {
        await patchEnv('ATTACHMENT_FILENAME', attachmentFilename.trim());
        result.attachmentFilename = attachmentFilename.trim();
      }
      result.message = (result.message || '') + ' Lampiran diperbarui';
    }

    if (!result.message) {
      return res.status(400).json({ error: 'Missing field to update' });
    }

    await triggerRedeploy();
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
