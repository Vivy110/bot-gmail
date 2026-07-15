module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  const { GMAIL_USER, RECIPIENTS, EMAIL_SUBJECT, ATTACHMENT_FILENAME, ATTACHMENT_URL, BOT_ENABLED, BOT_INTERVAL_HOURS, LAST_SENT_AT } = process.env;

  const maskedEmail = GMAIL_USER ? GMAIL_USER.trim().replace(/(.{2}).*(@.*)/, '$1***$2') : '-';
  const lastSent = LAST_SENT_AT ? parseInt(LAST_SENT_AT) : 0;

  res.status(200).json({
    enabled: BOT_ENABLED === 'true',
    interval: parseInt(BOT_INTERVAL_HOURS || '5'),
    recipients: RECIPIENTS || '',
    subject: EMAIL_SUBJECT || '',
    attachment: ATTACHMENT_FILENAME || (ATTACHMENT_URL ? 'Ada' : '-'),
    attachmentUrl: ATTACHMENT_URL || '',
    sender: maskedEmail,
    lastSent: lastSent > 0 ? new Date(lastSent).toISOString() : null
  });
};
