const nodemailer = require('nodemailer');
const { fetchEnv, patchEnv } = require('./_vercel');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const env = await fetchEnv();
  const authHeader = req.headers.authorization || '';
  if (env.CRON_SECRET && authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (env.BOT_ENABLED === 'false') {
    return res.status(200).json({ success: false, message: 'Bot is disabled' });
  }

  const intervalH = parseInt(env.BOT_INTERVAL_HOURS || '5');
  if (env.LAST_SENT_AT) {
    const last = parseInt(env.LAST_SENT_AT);
    const elapsed = (Date.now() - last) / 3600000;
    if (elapsed < intervalH) {
      const next = Math.ceil(intervalH - elapsed);
      return res.status(200).json({ success: false, message: `Waiting. Next send in ~${next}h` });
    }
  }

  const user = env.GMAIL_USER;
  const pass = env.GMAIL_APP_PASS;

  if (!user || !pass) {
    return res.status(500).json({ error: 'Gmail credentials not configured' });
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass }
  });

  const recipients = (env.RECIPIENTS || '').split(',').map(e => e.trim()).filter(e => e);
  if (!recipients.length) {
    return res.status(500).json({ error: 'No recipients configured' });
  }

  const attachments = [];
  if (env.ATTACHMENT_URL) {
    try {
      const resp = await fetch(env.ATTACHMENT_URL, { signal: AbortSignal.timeout(15000) });
      if (resp.ok) {
        attachments.push({
          filename: env.ATTACHMENT_FILENAME || 'attachment',
          content: Buffer.from(await resp.arrayBuffer())
        });
      }
    } catch (err) {
      console.error('Attachment failed:', err.message);
    }
  }

  let body = '';
  if (env.EMAIL_BODY_B64) {
    body = Buffer.from(env.EMAIL_BODY_B64, 'base64').toString('utf-8');
  }

  try {
    const info = await transporter.sendMail({
      from: user,
      to: recipients.join(', '),
      subject: env.EMAIL_SUBJECT || '',
      text: body,
      attachments
    });

    await patchEnv('LAST_SENT_AT', String(Date.now()));

    return res.status(200).json({
      success: true,
      message: `Email sent to ${recipients.length} recipients`,
      messageId: info.messageId,
      recipients
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
