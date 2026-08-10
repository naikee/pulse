interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Transactional email sender.
 * Uses Resend when a key is configured; otherwise logs the message in dev so
 * flows (verification, reset, OTP) remain testable without a provider.
 */
export async function sendEmail({ to, subject, html, text }: EmailPayload): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.info(
      `\n[email:dev] → ${to}\nsubject: ${subject}\nhtml: ${html.slice(0, 200)}...\n`
    );
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? "Pulse <no-reply@pulse.app>",
      to,
      subject,
      html,
      ...(text ? { text } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Email send failed (${res.status}): ${body}`);
  }
}