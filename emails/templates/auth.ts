function shell({ title, body }: { title: string; body: string }): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f5;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#ffffff;border-radius:16px;padding:32px;">
            <tr>
              <td align="center" style="padding-bottom:24px;">
                <span style="font-size:24px;font-weight:800;letter-spacing:-0.02em;color:#18181b;">Pulse</span>
              </td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.6;color:#3f3f46;">${body}</td>
            </tr>
          </table>
          <p style="font-size:12px;color:#71717a;margin-top:24px;">
            You received this email because you have an account with Pulse.<br />
            If you didn't request this, you can safely ignore it.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function button(url: string, label: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;">
    <tr>
      <td align="center">
        <a href="${url}" style="display:inline-block;background-color:#111827;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 28px;border-radius:9999px;">${label}</a>
      </td>
    </tr>
  </table>`;
}

export function verificationEmailHtml({ url, name }: { url: string; name: string }): string {
  return shell({
    title: "Verify your email",
    body: `Hi ${name},<br /><br />Thanks for signing up for Pulse. Please confirm your email address to activate your account.${button(
      url,
      "Verify email"
    )}<p style="font-size:13px;color:#71717a;">Or copy this link:<br /><a href="${url}" style="color:#111827;">${url}</a></p><p style="font-size:13px;color:#71717a;">This link expires in 1 hour.</p>`,
  });
}

export function resetPasswordEmailHtml({ url, name }: { url: string; name: string }): string {
  return shell({
    title: "Reset your password",
    body: `Hi ${name},<br /><br />We received a request to reset your password. Click the button below to choose a new one. If you didn't request this, you can safely ignore this email.${button(
      url,
      "Reset password"
    )}<p style="font-size:13px;color:#71717a;">Or copy this link:<br /><a href="${url}" style="color:#111827;">${url}</a></p><p style="font-size:13px;color:#71717a;">This link expires in 1 hour.</p>`,
  });
}
