const nodemailer = require('nodemailer');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { GMAIL_USER, GMAIL_APP_PASS, RECIPIENTS, EMAIL_SUBJECT, EMAIL_BODY_B64, ATTACHMENT_URL, ATTACHMENT_FILENAME } = process.env;

  if (!GMAIL_USER || !GMAIL_APP_PASS) {
    return res.status(500).json({ error: 'Gmail credentials not configured' });
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASS }
  });

  const recipients = RECIPIENTS.split(',').map(e => e.trim()).filter(e => e);
  const attachments = [];

  if (ATTACHMENT_URL) {
    try {
      const resp = await fetch(ATTACHMENT_URL, { signal: AbortSignal.timeout(15000) });
      if (resp.ok) {
        const buffer = Buffer.from(await resp.arrayBuffer());
        attachments.push({ filename: ATTACHMENT_FILENAME || 'attachment', content: buffer });
      }
    } catch (err) {
      console.error('Attachment failed:', err.message);
    }
  }

  let body = '';
  if (EMAIL_BODY_B64) {
    body = Buffer.from(EMAIL_BODY_B64, 'base64').toString('utf-8');
  }

  try {
    const info = await transporter.sendMail({
      from: GMAIL_USER,
      to: recipients.join(', '),
      subject: EMAIL_SUBJECT,
      text: body,
      attachments
    });
    return res.status(200).json({ success: true, messageId: info.messageId, recipients });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
