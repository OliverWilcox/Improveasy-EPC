import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const RESEND_KEY  = Deno.env.get('RESEND_API_KEY')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const FROM   = 'Improveasy <noreply@improveasy.com>';
const PHONE  = '0161 504 0204';
const CONTACT_EMAIL = 'app@improveasy.com';

serve(async (req) => {
  try {
    const { user, email_data } = await req.json();
    const { email_action_type, token, token_hash, redirect_to } = email_data ?? {};
    const name = user?.user_metadata?.name || user?.user_metadata?.full_name || user?.email || 'there';
    const firstName = name.split(' ')[0];

    let payload: { to: string[]; subject: string; html: string; text: string } | null = null;

    if (email_action_type === 'signup') {
      payload = verifyEmailPayload({ to: user.email, firstName, token });
    } else if (email_action_type === 'recovery') {
      payload = resetPasswordOtpPayload({ to: user.email, firstName, token });
    } else if (email_action_type === 'reauthentication') {
      payload = twoFactorPayload({ to: user.email, firstName, token });
    } else {
      // Unknown type — let Supabase fall through
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, ...payload }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error('[auth-email-hook] Resend error:', err);
      return new Response(JSON.stringify({ error: err }), { status: 500 });
    }

    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (e: any) {
    console.error('[auth-email-hook]', e.message);
    return new Response(JSON.stringify({ error: e.message }), { status: 500 });
  }
});

// ─── Templates ──────────────────────────────────────────────────────────────

function verifyEmailPayload({ to, firstName, token }: { to: string; firstName: string; token: string }) {
  return {
    to: [to],
    subject: 'Verify your Improveasy account',
    html: wrapper('Verify Your Email', 'Enter the code below in the Improveasy app to verify your email address.', `
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        Hi <strong>${firstName}</strong>,
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        Thanks for signing up to Improveasy. Use the code below to verify your email address and complete your registration.
      </td></tr>

      <tr><td style="padding:0 40px 32px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="background-color:#0D1F3C;border-radius:12px;padding:32px 24px;text-align:center;">
          <tr><td>
            <p style="margin:0 0 10px;font-size:11px;font-weight:800;color:#C5F000;letter-spacing:2px;text-transform:uppercase;">Your verification code</p>
            <p style="margin:0;font-size:42px;font-weight:900;color:#ffffff;letter-spacing:10px;font-family:'Courier New',Courier,monospace;">${token}</p>
            <p style="margin:12px 0 0;font-size:12px;color:#9ca3af;">Valid for 10 minutes — do not share this code.</p>
          </td></tr>
        </table>
      </td></tr>

      <tr><td style="padding:0 40px 24px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="background-color:#f8fafc;border-radius:10px;border:1px solid #e5e7eb;">
          <tr><td style="padding:20px 24px;">
            ${[
              ['1', 'Open the Improveasy app'],
              ['2', 'Enter the 6-digit code above'],
              ['3', 'Your email will be verified and your account submitted for approval'],
            ].map(([n, t]) => `
              <div style="display:flex;align-items:center;margin-bottom:${n === '3' ? '0' : '14px'};">
                <span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;background-color:#C5F000;border-radius:50%;font-size:12px;font-weight:900;color:#0D1F3C;flex-shrink:0;margin-right:12px;">${n}</span>
                <span style="font-size:13px;color:#374151;line-height:20px;">${t}</span>
              </div>`).join('')}
          </td></tr>
        </table>
      </td></tr>

      <tr><td style="padding:0 40px 28px;font-size:13px;color:#6b7280;line-height:22px;">
        Didn't create an Improveasy account? You can safely ignore this email.
        If you have questions, contact us at
        <a href="mailto:${CONTACT_EMAIL}" style="color:#0D1F3C;font-weight:700;">${CONTACT_EMAIL}</a>.
      </td></tr>
    `),
    text: `Hi ${firstName},\n\nYour Improveasy verification code is: ${token}\n\nThis code is valid for 10 minutes. Open the app and enter it to verify your email.\n\nIf you didn't sign up for Improveasy, please ignore this email.\n\nKind regards,\nThe Improveasy Team`,
  };
}

function resetPasswordOtpPayload({ to, firstName, token }: { to: string; firstName: string; token: string }) {
  return {
    to: [to],
    subject: 'Reset your Improveasy password',
    html: wrapper('Reset Your Password', 'Enter the code below in the app to reset your Improveasy password.', `
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        Hi <strong>${firstName}</strong>,
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        We received a request to reset the password for your Improveasy account.
        Enter the code below in the app to choose a new password — valid for <strong>1 hour</strong>.
      </td></tr>

      <tr><td style="padding:0 40px 32px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="background-color:#0D1F3C;border-radius:12px;padding:32px 24px;text-align:center;">
          <tr><td>
            <p style="margin:0 0 10px;font-size:11px;font-weight:800;color:#C5F000;letter-spacing:2px;text-transform:uppercase;">Your reset code</p>
            <p style="margin:0;font-size:42px;font-weight:900;color:#ffffff;letter-spacing:10px;font-family:'Courier New',Courier,monospace;">${token}</p>
            <p style="margin:12px 0 0;font-size:12px;color:#9ca3af;">Valid for 1 hour — do not share this code.</p>
          </td></tr>
        </table>
      </td></tr>

      <tr><td style="padding:0 40px 24px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="background-color:#f8fafc;border-radius:10px;border:1px solid #e5e7eb;">
          <tr><td style="padding:20px 24px;">
            ${[
              ['1', 'Open the Improveasy app'],
              ['2', 'Enter the 6-digit code above when prompted'],
              ['3', 'Choose your new password'],
            ].map(([n, t]) => `
              <div style="display:flex;align-items:center;margin-bottom:${n === '3' ? '0' : '14px'};">
                <span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;background-color:#C5F000;border-radius:50%;font-size:12px;font-weight:900;color:#0D1F3C;flex-shrink:0;margin-right:12px;">${n}</span>
                <span style="font-size:13px;color:#374151;line-height:20px;">${t}</span>
              </div>`).join('')}
          </td></tr>
        </table>
      </td></tr>

      <tr><td style="padding:0 40px 28px;font-size:13px;color:#6b7280;line-height:22px;">
        Didn't request a password reset? You can safely ignore this email — your account remains secure.
        For help, contact us at <a href="mailto:${CONTACT_EMAIL}" style="color:#0D1F3C;font-weight:700;">${CONTACT_EMAIL}</a>
        or call <strong>${PHONE}</strong>.
      </td></tr>
    `),
    text: `Hi ${firstName},\n\nYour Improveasy password reset code is: ${token}\n\nThis code is valid for 1 hour. Open the app and enter it when prompted to choose a new password.\n\nIf you didn't request this, please ignore this email.\n\nKind regards,\nThe Improveasy Team`,
  };
}

function twoFactorPayload({ to, firstName, token }: { to: string; firstName: string; token: string }) {
  return {
    to: [to],
    subject: 'Your Improveasy login code',
    html: wrapper('Your Login Code', 'Use the code below to complete your sign-in to Improveasy.', `
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        Hi <strong>${firstName}</strong>,
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        Use the code below to complete your sign-in. It expires in <strong>10 minutes</strong>.
      </td></tr>

      <tr><td style="padding:0 40px 32px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="background-color:#0D1F3C;border-radius:12px;padding:32px 24px;text-align:center;">
          <tr><td>
            <p style="margin:0 0 10px;font-size:11px;font-weight:800;color:#C5F000;letter-spacing:2px;text-transform:uppercase;">Login code</p>
            <p style="margin:0;font-size:42px;font-weight:900;color:#ffffff;letter-spacing:10px;font-family:'Courier New',Courier,monospace;">${token}</p>
            <p style="margin:12px 0 0;font-size:12px;color:#9ca3af;">Valid for 10 minutes — do not share this code.</p>
          </td></tr>
        </table>
      </td></tr>

      <tr><td style="padding:0 40px 28px;font-size:13px;color:#6b7280;line-height:22px;">
        If you didn't try to sign in, your account may be at risk. Please contact us immediately at
        <a href="mailto:${CONTACT_EMAIL}" style="color:#0D1F3C;font-weight:700;">${CONTACT_EMAIL}</a>
        or call <strong>${PHONE}</strong>.
      </td></tr>
    `),
    text: `Hi ${firstName},\n\nYour Improveasy login code is: ${token}\n\nThis code is valid for 10 minutes. Do not share it with anyone.\n\nIf you didn't try to sign in, contact us at ${CONTACT_EMAIL} immediately.\n\nKind regards,\nThe Improveasy Team`,
  };
}

// ─── Shared HTML wrapper (matches send-email edge function style) ─────────────

function wrapper(title: string, preheader: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:Arial,Helvetica,sans-serif;">
<span style="display:none;max-height:0;overflow:hidden;">${preheader}</span>
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f3f4f6;padding:32px 16px;">
  <tr><td align="center">
    <table cellpadding="0" cellspacing="0" border="0" width="600"
      style="max-width:600px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
      <tr>
        <td bgcolor="#0D1F3C" style="background-color:#0D1F3C;padding:28px 40px;">
          <span style="font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">improv<span style="color:#C5F000;">easy</span></span>
        </td>
      </tr>
      <tr><td style="padding:36px 40px 8px;">
        <p style="margin:0;font-size:26px;font-weight:900;color:#0D1F3C;line-height:32px;">${title}</p>
      </td></tr>
      ${body}
      <tr>
        <td bgcolor="#f8fafc" style="background-color:#f8fafc;padding:20px 40px;border-top:1px solid #e5e7eb;">
          <p style="margin:0 0 4px;font-size:13px;font-weight:800;color:#0D1F3C;">improveasy</p>
          <p style="margin:0;font-size:11px;color:#9ca3af;">${PHONE} · ${CONTACT_EMAIL} · improveasy.com</p>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
