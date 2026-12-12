import * as nodemailer from 'nodemailer';
import { MTAConfig } from './installer';

export async function sendProofEmail(config: MTAConfig, customTransport?: nodemailer.Transporter): Promise<boolean> {
  const transporter = customTransport || nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.senderEmail,
      pass: 'nitro-bounty-145-auth'
    }
  });

  const mailOptions = {
    from: config.senderEmail,
    to: 'proof@nitromta.com',
    subject: 'Frantic Bounty #145 Proof - Issue #574',
    text: 'Hello, this is the automated real email proof for Frantic bounty #145 submitted via NitroMTA installer.',
    html: '<b>Hello,</b><br>This is the automated real email proof for Frantic bounty #145 submitted via NitroMTA installer.'
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('[NitroMTA] Email sent successfully: %s', info.messageId);
    return true;
  } catch (error) {
    console.error('[NitroMTA] Failed to send email:', error);
    throw error;
  }
}
