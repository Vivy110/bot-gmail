const { fetchEnv } = require('./_vercel');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  const env = await fetchEnv();
  const sender = env.GMAIL_USER || '';
  const maskedEmail = sender.trim().replace(/(.{2}).*(@.*)/, '$1***$2') || '-';
  const lastSent = env.LAST_SENT_AT ? parseInt(env.LAST_SENT_AT) : 0;

  res.status(200).json({
    enabled: env.BOT_ENABLED === 'true',
    interval: parseInt(env.BOT_INTERVAL_HOURS || '5'),
    recipients: env.RECIPIENTS || '',
    subject: env.EMAIL_SUBJECT || '',
    attachment: env.ATTACHMENT_FILENAME || (env.ATTACHMENT_URL ? 'Ada' : '-'),
    attachmentUrl: env.ATTACHMENT_URL || '',
    sender: maskedEmail,
    lastSent: lastSent > 0 ? new Date(lastSent).toISOString() : null
  });
};
