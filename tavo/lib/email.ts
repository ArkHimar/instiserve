/**
 * Email delivery for password-reset links.
 *
 * When SMTP_URL is configured a real email is attempted (requires
 * `npm install nodemailer` — see README). Otherwise the link is logged to the
 * server console. In development the link is also returned to the UI so the
 * full flow can be verified without a mail server.
 */

export async function sendPasswordResetEmail(
  to: string,
  link: string,
): Promise<void> {
  // Always leave a server-side trail (never includes the password itself).
  console.log(`[tavo] password reset requested for ${to}`);
  console.log(`[tavo] reset link: ${link}`);

  const smtp = process.env.SMTP_URL;
  if (!smtp) return;

  try {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport(smtp);
    await transport.sendMail({
      from: process.env.SMTP_FROM ?? "Tavo <no-reply@tavo.local>",
      to,
      subject: "Reset your Tavo password",
      text: `Reset your Tavo password by opening this link (valid for 1 hour):\n\n${link}\n\nIf you didn't request this, you can ignore this email.`,
      html: `<p>Reset your Tavo password by opening the link below (valid for 1 hour):</p><p><a href="${link}">${link}</a></p><p>If you didn't request this, you can ignore this email.</p>`,
    });
    console.log(`[tavo] reset email delivered to ${to}`);
  } catch (error) {
    console.error(
      "[tavo] failed to send reset email — falling back to console log:",
      error instanceof Error ? error.message : error,
    );
  }
}
