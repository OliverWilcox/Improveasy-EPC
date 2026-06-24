import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RESEND_KEY          = Deno.env.get('RESEND_API_KEY')!;
const SUPABASE_URL        = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const FROM         = 'Improveasy <noreply@improveasy.com>';
const PHONE        = '0161 504 0204';
const CONTACT_EMAIL = 'app@improveasy.com';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    const { action, email, code, newPassword } = await req.json();

    if (!email || typeof email !== 'string') {
      return json({ error: 'Email is required' }, 400);
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // ── REQUEST: generate code + send email ───────────────────────────────
    if (action === 'request') {
      const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = new Date(Date.now() + 3600_000).toISOString();

      // Invalidate any previous unused codes for this email
      await admin
        .from('password_reset_codes')
        .update({ used: true })
        .eq('email', email.toLowerCase())
        .eq('used', false);

      await admin.from('password_reset_codes').insert({
        email: email.toLowerCase(),
        code: resetCode,
        expires_at: expiresAt,
      });

      // Get user's first name for the email greeting (graceful fallback)
      let firstName = email.split('@')[0];
      try {
        const { data: userId } = await admin.rpc('get_user_id_by_email', { user_email: email });
        if (userId) {
          const { data: { user } } = await admin.auth.admin.getUserById(userId);
          const name = user?.user_metadata?.name || user?.user_metadata?.full_name || '';
          if (name) firstName = name.split(' ')[0];
        }
      } catch (_) { /* ignore */ }

      await sendResetEmail(email, firstName, resetCode);

      // Always return success (don't reveal whether email is registered)
      return json({ success: true });
    }

    // ── VERIFY: check code + update password ─────────────────────────────
    if (action === 'verify') {
      if (!code || !newPassword) return json({ error: 'Code and new password are required' }, 400);
      if (newPassword.length < 8) return json({ error: 'Password must be at least 8 characters' }, 400);

      // Look up a valid unused code
      const { data: rows } = await admin
        .from('password_reset_codes')
        .select('*')
        .eq('email', email.toLowerCase())
        .eq('code', String(code).trim())
        .eq('used', false)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1);

      if (!rows || rows.length === 0) {
        return json({ error: 'Invalid or expired code. Please request a new one.' }, 400);
      }

      // Mark code as used
      await admin.from('password_reset_codes').update({ used: true }).eq('id', rows[0].id);

      // Get user ID via our helper function
      const { data: userId, error: rpcErr } = await admin.rpc('get_user_id_by_email', { user_email: email });
      if (rpcErr || !userId) return json({ error: 'Account not found.' }, 400);

      // Update password via admin API
      const { error: updateErr } = await admin.auth.admin.updateUserById(userId, {
        password: newPassword,
      });
      if (updateErr) return json({ error: updateErr.message }, 400);

      return json({ success: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (e: any) {
    console.error('[reset-password]', e.message);
    return json({ error: e.message }, 500);
  }
});

function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

async function sendResetEmail(to: string, firstName: string, code: string) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Reset Your Password</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:Arial,Helvetica,sans-serif;">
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
        <p style="margin:0;font-size:26px;font-weight:900;color:#0D1F3C;line-height:32px;">Reset Your Password</p>
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        Hi <strong>${firstName}</strong>,
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        We received a request to reset the password for your Improveasy account.
        Enter the code below in the app to choose a new password — valid for <strong>1 hour</strong>.
      </td></tr>
      <tr><td style="padding:0 40px 32px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="background-color:#0D1F3C;border-radius:12px;text-align:center;">
          <tr><td style="padding:32px 24px;">
            <p style="margin:0 0 10px;font-size:11px;font-weight:800;color:#C5F000;letter-spacing:2px;text-transform:uppercase;">Your reset code</p>
            <p style="margin:0;font-size:42px;font-weight:900;color:#ffffff;letter-spacing:10px;font-family:'Courier New',Courier,monospace;">${code}</p>
            <p style="margin:12px 0 0;font-size:12px;color:#9ca3af;">Valid for 1 hour — do not share this code.</p>
          </td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 40px 24px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="background-color:#f8fafc;border-radius:10px;border:1px solid #e5e7eb;">
          <tr><td style="padding:20px 24px;">
            <div style="display:flex;align-items:center;margin-bottom:14px;">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;background-color:#C5F000;border-radius:50%;font-size:12px;font-weight:900;color:#0D1F3C;flex-shrink:0;margin-right:12px;">1</span>
              <span style="font-size:13px;color:#374151;">Open the Improveasy app</span>
            </div>
            <div style="display:flex;align-items:center;margin-bottom:14px;">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;background-color:#C5F000;border-radius:50%;font-size:12px;font-weight:900;color:#0D1F3C;flex-shrink:0;margin-right:12px;">2</span>
              <span style="font-size:13px;color:#374151;">Enter the 6-digit code when prompted</span>
            </div>
            <div style="display:flex;align-items:center;">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;background-color:#C5F000;border-radius:50%;font-size:12px;font-weight:900;color:#0D1F3C;flex-shrink:0;margin-right:12px;">3</span>
              <span style="font-size:13px;color:#374151;">Choose your new password</span>
            </div>
          </td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 40px 28px;font-size:13px;color:#6b7280;line-height:22px;">
        Didn't request a password reset? You can safely ignore this email — your account remains secure.
        For help: <a href="mailto:${CONTACT_EMAIL}" style="color:#0D1F3C;font-weight:700;">${CONTACT_EMAIL}</a>
        or <strong>${PHONE}</strong>.
      </td></tr>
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

  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      subject: 'Reset your Improveasy password',
      html,
      text: `Hi ${firstName},\n\nYour Improveasy password reset code is: ${code}\n\nThis code is valid for 1 hour. Open the app and enter it when prompted.\n\nIf you didn't request this, please ignore this email.\n\nKind regards,\nThe Improveasy Team\n${PHONE} | ${CONTACT_EMAIL}`,
    }),
  });
}
