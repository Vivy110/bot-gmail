const nodemailer = require('nodemailer');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { GMAIL_USER, GMAIL_APP_PASS, RECIPIENTS, EMAIL_SUBJECT, EMAIL_BODY, ATTACHMENT_URL, CRON_SECRET } = process.env;

  const authHeader = req.headers.authorization || '';
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (!GMAIL_USER || !GMAIL_APP_PASS) {
    return res.status(500).json({ error: 'Gmail credentials not configured' });
  }

  if (!RECIPIENTS) {
    return res.status(500).json({ error: 'No recipients configured' });
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: GMAIL_USER,
      pass: GMAIL_APP_PASS
    }
  });

  const recipients = RECIPIENTS.split(',').map(e => e.trim()).filter(e => e);
  const attachments = [];

  if (ATTACHMENT_URL) {
    try {
      const response = await fetch(ATTACHMENT_URL);
      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer());
        const urlParts = ATTACHMENT_URL.split('/');
        const filename = urlParts[urlParts.length - 1] || 'attachment';
        attachments.push({ filename, content: buffer });
      }
    } catch (err) {
      console.error('Failed to fetch attachment:', err.message);
    }
  }

  const body = (EMAIL_BODY || '').replace(/\\n/g, '\n');

  const mailOptions = {
    from: GMAIL_USER,
    to: recipients.join(', '),
    subject: EMAIL_SUBJECT || '(No Subject)',
    text: body,
    attachments
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`Email sent to ${recipients.length} recipients. ID: ${info.messageId}`);
    return res.status(200).json({
      success: true,
      message: `Email sent to ${recipients.length} recipients`,
      messageId: info.messageId,
      recipients: recipients
    });
  } catch (err) {
    console.error('Send failed:', err.message);
    return res.status(500).json({
      success: false,
      error: err.message
    });
  }
};
