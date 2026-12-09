import { env, isMailConfigured, isProduction } from '../config/env.js';

interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Sends an e-mail through the MailerSend API (https://developers.mailersend.com/api/v1/email.html). */
export const sendMail = async (message: MailMessage): Promise<void> => {
  if (!isMailConfigured) {
    if (isProduction) {
      throw new Error('E-mail is not configured (MAILERSEND_API_KEY / MAIL_FROM_EMAIL)');
    }
    // Local development without MailerSend: print the message so links can still be used.
    console.log(`\n[mail] To: ${message.to}\n[mail] Subject: ${message.subject}\n${message.text}\n`);
    return;
  }

  const response = await fetch('https://api.mailersend.com/v1/email', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.mail.mailersendApiKey}`,
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify({
      from: { email: env.mail.fromEmail, name: env.mail.fromName },
      to: [{ email: message.to }],
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
  });

  if (!response.ok) {
    throw new Error(`MailerSend responded ${response.status}: ${(await response.text()).slice(0, 500)}`);
  }
};
