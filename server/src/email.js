/**
 * Transactional email (order confirmation + access recovery). Drivers:
 * - console: logs the message (dev/sandbox default — no email is sent)
 * - brevo:   Brevo transactional API (https://api.brevo.com/v3/smtp/email)
 * - resend:  Resend API (https://api.resend.com/emails)
 *
 * Contract: purchasers are NEVER auto-subscribed to marketing lists here.
 * Confirmation mail carries download links only.
 */

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function confirmationMail({ siteBaseUrl, product, order, downloads, testMode }) {
  const subject = testMode
    ? `[TEST] Your ${product.title} download links`
    : `Your ${product.title} download links`;
  const items = downloads
    .map((d) => `<li><a href="${escapeHtml(d.url)}">${escapeHtml(d.label)}</a> (${escapeHtml(d.format || 'PDF')})</li>`)
    .join('');
  const textItems = downloads.map((d) => `- ${d.label}: ${d.url}`).join('\n');
  const recoverUrl = `${siteBaseUrl.replace(/\/$/, '')}/playbooks/checkout/recover/`;
  const html = [
    `<p>Hi there — thanks for your purchase! Your order <strong>${escapeHtml(order.id)}</strong> is confirmed.</p>`,
    testMode ? '<p><strong>TEST MODE:</strong> this is a sandbox order; no real payment was processed.</p>' : '',
    '<p>Download your files (links expire after 72 hours; reply to this email if you need them re-sent):</p>',
    `<ul>${items}</ul>`,
    `<p>Lost this email? Re-request your links anytime: <a href="${escapeHtml(recoverUrl)}">${escapeHtml(recoverUrl)}</a></p>`,
    '<p>— Alger</p>',
  ].join('\n');
  const text = [
    `Thanks for your purchase! Order ${order.id} is confirmed.`,
    testMode ? 'TEST MODE: sandbox order, no real payment processed.' : '',
    '',
    'Download your files:',
    textItems,
    '',
    `Lost this email? Re-request links: ${recoverUrl}`,
    '',
    '— Alger',
  ]
    .filter((l) => l !== '')
    .join('\n');
  return { subject, html, text };
}

function recoveryMail({ siteBaseUrl, orders, downloadsByOrder, testMode }) {
  const subject = testMode ? '[TEST] Your playbook download links' : 'Your playbook download links';
  const blocks = orders.map((o) => {
    const links = (downloadsByOrder[o.id] || [])
      .map((d) => `<li><a href="${escapeHtml(d.url)}">${escapeHtml(d.label)}</a></li>`)
      .join('');
    return `<p><strong>${escapeHtml(o.productTitle || o.productId)}</strong> (order ${escapeHtml(o.id)}):</p><ul>${links}</ul>`;
  });
  const textBlocks = orders.map((o) => {
    const links = (downloadsByOrder[o.id] || []).map((d) => `- ${d.label}: ${d.url}`).join('\n');
    return `${o.productTitle || o.productId} (order ${o.id}):\n${links}`;
  });
  const html = [
    '<p>As requested, here are your download links:</p>',
    testMode ? '<p><strong>TEST MODE:</strong> sandbox order links.</p>' : '',
    ...blocks,
    `<p>No account needed — keep this email. Questions? Just reply.</p>`,
    `<p>— Alger</p>`,
    `<p><small>${escapeHtml(siteBaseUrl)}</small></p>`,
  ].join('\n');
  const text = [
    'As requested, here are your download links:',
    testMode ? 'TEST MODE: sandbox order links.' : '',
    '',
    ...textBlocks,
    '',
    'No account needed — keep this email. Questions? Just reply.',
    '— Alger',
  ]
    .filter((l) => l !== '')
    .join('\n');
  return { subject, html, text };
}

async function sendViaBrevo({ apiKey, from, to, subject, html, text }) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: { email: from }, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
  });
  if (!res.ok) throw new Error(`Brevo send failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
}

async function sendViaResend({ apiKey, from, to, subject, html, text }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html, text }),
  });
  if (!res.ok) throw new Error(`Resend send failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
}

function getMailer(config) {
  return {
    driver: config.emailDriver,
    async send({ to, subject, html, text }) {
      if (config.emailDriver === 'console') {
        console.log(`[email:console] to=${to} subject=${subject}\n${text}\n---`);
        return { delivered: false, driver: 'console' };
      }
      if (!config.emailFrom) throw new Error('EMAIL_FROM is required to send email.');
      if (config.emailDriver === 'brevo') {
        if (!config.brevoApiKey) throw new Error('BREVO_API_KEY is required.');
        await sendViaBrevo({ apiKey: config.brevoApiKey, from: config.emailFrom, to, subject, html, text });
        return { delivered: true, driver: 'brevo' };
      }
      if (!config.resendApiKey) throw new Error('RESEND_API_KEY is required.');
      await sendViaResend({ apiKey: config.resendApiKey, from: config.emailFrom, to, subject, html, text });
      return { delivered: true, driver: 'resend' };
    },
  };
}

export { getMailer, confirmationMail, recoveryMail };
