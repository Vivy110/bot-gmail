const nodemailer = require('nodemailer');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { GMAIL_USER, GMAIL_APP_PASS, RECIPIENTS, EMAIL_SUBJECT, EMAIL_BODY, EMAIL_BODY_B64, ATTACHMENT_URL, ATTACHMENT_FILENAME, CRON_SECRET, BOT_ENABLED, BOT_INTERVAL_HOURS, LAST_SENT_AT, VERCEL_TOKEN } = process.env;

  const authHeader = req.headers.authorization || '';
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (BOT_ENABLED === 'false') {
    return res.status(200).json({ success: false, message: 'Bot is disabled' });
  }

  const intervalH = parseInt(BOT_INTERVAL_HOURS || '5');
  if (LAST_SENT_AT) {
    const last = parseInt(LAST_SENT_AT);
    const elapsed = (Date.now() - last) / 3600000;
    if (elapsed < intervalH) {
      const next = Math.ceil(intervalH - elapsed);
      return res.status(200).json({ success: false, message: `Waiting. Next send in ~${next}h` });
    }
  }

  if (!GMAIL_USER || !GMAIL_APP_PASS) {
    return res.status(500).json({ error: 'Gmail credentials not configured' });
  }

  if (!RECIPIENTS) {
    return res.status(500).json({ error: 'No recipients configured' });
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASS }
  });

  const recipients = RECIPIENTS.split(',').map(e => e.trim()).filter(e => e);
  const attachments = [];

  if (ATTACHMENT_URL) {
    try {
      const response = await fetch(ATTACHMENT_URL, { signal: AbortSignal.timeout(15000) });
      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer());
        let filename = ATTACHMENT_FILENAME || 'attachment';
        if (!ATTACHMENT_FILENAME) {
          try {
            const u = new URL(ATTACHMENT_URL);
            const last = u.pathname.split('/').pop();
            if (last && last.includes('.')) filename = last;
          } catch (_) {}
        }
        attachments.push({ filename, content: buffer });
      }
    } catch (err) {
      console.error('Failed to fetch attachment:', err.message);
    }
  }

  let body = '';
  if (EMAIL_BODY_B64) {
    body = Buffer.from(EMAIL_BODY_B64, 'base64').toString('utf-8');
  } else if (EMAIL_BODY) {
    body = EMAIL_BODY.replace(/\\n/g, '\n');
  }

  try {
    const info = await transporter.sendMail({
      from: GMAIL_USER,
      to: recipients.join(', '),
      subject: EMAIL_SUBJECT || '(No Subject)',
      text: body,
      attachments
    });

    // Update LAST_SENT_AT via Vercel API
    if (VERCEL_TOKEN) {
      try {
        const listUrl = 'https://api.vercel.com/v9/projects/bot-gmail/env?teamId=vivy110s-projects';
        const listResp = await fetch(listUrl, { headers: { Authorization: `Bearer ${VERCEL_TOKEN}` } });
        const listData = await listResp.json();
        const lsEnv = (listData.envs || []).find(e => e.key === 'LAST_SENT_AT' && e.target.includes('production'));
        const now = String(Date.now());

        if (lsEnv) {
          await fetch(`https://api.vercel.com/v9/projects/bot-gmail/env/${lsEnv.id}?teamId=vivy110s-projects`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${VERCEL_TOKEN}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ value: now })
          });
        } else {
          await fetch('https://api.vercel.com/v10/projects/bot-gmail/env?teamId=vivy110s-projects', {
            method: 'POST',
            headers: { Authorization: `Bearer ${VERCEL_TOKEN}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: 'LAST_SENT_AT', value: now, type: 'plain', target: ['production'] })
          });
        }
      } catch (_) {}
    }

    console.log(`Email sent to ${recipients.length} recipients. ID: ${info.messageId}`);
    return res.status(200).json({
      success: true,
      message: `Email sent to ${recipients.length} recipients`,
      messageId: info.messageId,
      recipients: recipients
    });
  } catch (err) {
    console.error('Send failed:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
};
