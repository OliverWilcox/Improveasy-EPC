import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const RESEND_KEY = Deno.env.get('RESEND_API_KEY')!;
const FROM = 'Improveasy <noreply@improveasy.com>';
const PHONE = '0161 504 0204';
const EMAIL = 'app@improveasy.com';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    const { type, ...data } = await req.json();
    const payload = buildPayload(type, data);

    if (!payload) {
      return new Response(JSON.stringify({ error: 'Unknown email type' }), {
        status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, ...payload }),
    });

    const json = await res.json();
    return new Response(JSON.stringify(json), {
      status: res.status,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});

type Payload = { to: string[]; subject: string; html: string; text: string; attachments?: { filename: string; content: string; contentType: string }[] };

function buildPayload(type: string, data: Record<string, any>): Payload | null {
  switch (type) {
    case 'energy_report':        return energyReportEmail(data);
    case 'approval':             return approvalEmail(data);
    case 'decline':              return declineEmail(data);
    case 'message_notification': return messageNotificationEmail(data);
    case 'booking_confirmation': return bookingConfirmationEmail(data);
    case 'ticket_raised':        return ticketRaisedEmail(data);
    default: return null;
  }
}

function energyReportEmail({ to, clientName, reportHtml, pdfBase64 }: Record<string, any>): Payload {
  const payload: Payload = {
    to: [to],
    subject: 'Your Free Energy Report from Improveasy',
    html: reportHtml,
    text: `Hi ${clientName},\n\nYour personalised Free Energy Report from Improveasy is attached as a PDF.\n\nTo book a free call or survey:\n${PHONE} | ${EMAIL} | improveasy.com\n\nKind regards,\nThe Improveasy Team`,
  };

  if (pdfBase64) {
    payload.attachments = [{
      filename: `Improveasy_Energy_Report_${(clientName as string).replace(/\s+/g, '_')}.pdf`,
      content: pdfBase64,
      contentType: 'application/pdf',
    }];
  }

  return payload;
}

function approvalEmail({ to, name, firstName, referrerCode }: Record<string, any>): Payload {
  const greeting = firstName || name;

  const commissionRows = [
    ['Loft Insulation',          '£30'],
    ['Cavity Wall Insulation',   '£50'],
    ['Gas Boiler Replacement',   '£100'],
    ['Battery Storage',          '£100'],
    ['Air Source Heat Pump',     '£500'],
    ['Solar PV',                 '£500'],
  ].map(([measure, amount]) => `
    <tr>
      <td style="padding:10px 16px;font-size:13px;color:#374151;border-bottom:1px solid #e5e7eb;">${measure}</td>
      <td style="padding:10px 16px;font-size:13px;font-weight:800;color:#16a34a;text-align:right;border-bottom:1px solid #e5e7eb;">${amount}</td>
    </tr>`).join('');

  const referrerBlock = referrerCode ? `
    <tr><td style="padding:0 40px 28px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%"
        style="background-color:#0D1F3C;border-radius:10px;padding:20px 24px;">
        <tr><td>
          <p style="margin:0 0 6px;font-size:11px;font-weight:800;color:#C5F000;letter-spacing:1px;text-transform:uppercase;">Your Referrer Code</p>
          <p style="margin:0;font-size:28px;font-weight:900;color:#ffffff;letter-spacing:3px;">${referrerCode}</p>
          <p style="margin:6px 0 0;font-size:12px;color:#9ca3af;">Share this with every homeowner you refer — it's how we track your commission.</p>
        </td></tr>
      </table>
    </td></tr>` : '';

  const howItWorks = `
    <tr><td style="padding:0 40px 8px;">
      <p style="margin:0;font-size:17px;font-weight:900;color:#0D1F3C;">How It Works</p>
    </td></tr>
    <tr><td style="padding:0 40px 24px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%">
        ${[
          ['1', 'Register a Property', 'Use the app to register a homeowner and send them a Free Energy Report.'],
          ['2', 'Book a Free Call',    'The homeowner books a free energy advice call with our team.'],
          ['3', 'We Handle Everything','Our advisors will guide the homeowner through the grant process and arrange installation.'],
          ['4', 'Earn Commission',     'Once installation is complete and approved, your commission is released — no chasing required.'],
        ].map(([num, title, desc]) => `
          <tr>
            <td valign="top" style="padding:0 12px 16px 0;width:36px;">
              <div style="width:32px;height:32px;background-color:#C5F000;border-radius:50%;text-align:center;line-height:32px;font-size:14px;font-weight:900;color:#0D1F3C;">${num}</div>
            </td>
            <td valign="top" style="padding:4px 0 16px;">
              <p style="margin:0 0 3px;font-size:14px;font-weight:800;color:#111827;">${title}</p>
              <p style="margin:0;font-size:13px;color:#6b7280;line-height:20px;">${desc}</p>
            </td>
          </tr>`).join('')}
      </table>
    </td></tr>`;

  const thingsToDo = `
    <tr><td style="padding:0 40px 8px;">
      <p style="margin:0;font-size:17px;font-weight:900;color:#0D1F3C;">Things To Do First</p>
    </td></tr>
    <tr><td style="padding:0 40px 28px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%"
        style="background-color:#f8fafc;border-radius:10px;border:1px solid #e5e7eb;">
        <tr><td style="padding:20px 24px;">
          ${[
            'Download the Improveasy app and log in with your approved account',
            'Complete your profile — add your photo and contact details',
            'Register your first property to send a Free Energy Report',
            'Share your referrer code with every homeowner you refer',
            'Bookmark the help section — our support team is always on hand',
          ].map(item => `
            <div style="display:flex;align-items:flex-start;margin-bottom:12px;">
              <span style="display:inline-block;width:18px;height:18px;background-color:#C5F000;border-radius:50%;text-align:center;line-height:18px;font-size:11px;font-weight:900;color:#0D1F3C;flex-shrink:0;margin-right:10px;margin-top:1px;">✓</span>
              <span style="font-size:13px;color:#374151;line-height:20px;">${item}</span>
            </div>`).join('')}
        </td></tr>
      </table>
    </td></tr>`;

  return {
    to: [to],
    subject: `Welcome to Improveasy, ${greeting} — your account is approved!`,
    html: wrapper('Welcome to Improveasy! 🎉', `Great news ${greeting} — your account has been approved and you can now start earning commission.`, `
      <tr><td style="padding:0 40px 20px;font-size:16px;color:#374151;line-height:26px;">
        Hi <strong>${greeting}</strong>,
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        Great news — your Improveasy assessor account has been <strong style="color:#16a34a;">approved</strong>!
        You can now log in to the app and start registering properties, sending Free Energy Reports, and earning commission.
      </td></tr>

      ${referrerBlock}

      <tr><td style="padding:0 40px 8px;">
        <p style="margin:0;font-size:17px;font-weight:900;color:#0D1F3C;">Your Commission Rates</p>
        <p style="margin:6px 0 0;font-size:13px;color:#6b7280;">Earn commission for every successful installation.</p>
      </td></tr>
      <tr><td style="padding:0 40px 24px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="border-radius:10px;border:1px solid #e5e7eb;overflow:hidden;">
          <tr>
            <th style="padding:10px 16px;font-size:11px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px;text-align:left;background-color:#f8fafc;border-bottom:1px solid #e5e7eb;">Measure</th>
            <th style="padding:10px 16px;font-size:11px;font-weight:800;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px;text-align:right;background-color:#f8fafc;border-bottom:1px solid #e5e7eb;">Commission</th>
          </tr>
          ${commissionRows}
        </table>
      </td></tr>

      ${howItWorks}
      ${thingsToDo}

      <tr><td style="padding:0 40px 28px;text-align:center;">
        <table cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
          <tr><td bgcolor="#C5F000" style="background-color:#C5F000;border-radius:8px;padding:14px 40px;">
            <span style="font-size:15px;font-weight:800;color:#0D1F3C;">Open the Improveasy App</span>
          </td></tr>
        </table>
      </td></tr>

      <tr><td style="padding:0 40px 28px;font-size:13px;color:#6b7280;line-height:22px;text-align:center;">
        Got a question? Call us on <strong style="color:#0D1F3C;">${PHONE}</strong> or email
        <a href="mailto:${EMAIL}" style="color:#0D1F3C;font-weight:700;">${EMAIL}</a>
      </td></tr>
    `),
    text: [
      `Hi ${greeting},`,
      ``,
      `Great news — your Improveasy assessor account has been approved!`,
      ``,
      referrerCode ? `Your Referrer Code: ${referrerCode}` : '',
      referrerCode ? `Share this code with every homeowner you refer — it's how we track your commission.` : '',
      referrerCode ? `` : '',
      `Commission Rates:`,
      `• Loft Insulation — £30`,
      `• Cavity Wall Insulation — £50`,
      `• Gas Boiler Replacement — £100`,
      `• Battery Storage — £100`,
      `• Air Source Heat Pump — £500`,
      `• Solar PV — £500`,
      ``,
      `How It Works:`,
      `1. Register a property and send a Free Energy Report`,
      `2. The homeowner books a free energy advice call`,
      `3. We handle the grant process and installation`,
      `4. Your commission is released once installation is complete`,
      ``,
      `Things To Do:`,
      `✓ Download the app and log in`,
      `✓ Complete your profile`,
      `✓ Register your first property`,
      `✓ Share your referrer code with every homeowner`,
      ``,
      `Any questions? Call us on ${PHONE} or email ${EMAIL}`,
      ``,
      `Welcome to the team,`,
      `The Improveasy Team`,
    ].filter(l => l !== undefined).join('\n'),
  };
}

function declineEmail({ to, name }: Record<string, any>): Payload {
  return {
    to: [to],
    subject: 'Update on your Improveasy application',
    html: wrapper('Application Update', 'An update regarding your Improveasy account application.', `
      <tr><td style="padding:0 40px 20px;font-size:16px;color:#374151;line-height:26px;">
        Hi <strong>${name}</strong>,
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        Thank you for applying to join Improveasy. Unfortunately, after reviewing your
        application we are unable to approve your account at this time.
      </td></tr>
      <tr><td style="padding:0 40px 32px;font-size:14px;color:#6b7280;line-height:24px;">
        If you believe this is an error or would like to discuss your application,
        please contact us at <a href="mailto:${EMAIL}" style="color:#0D1F3C;font-weight:700;">${EMAIL}</a>
        or call <strong>${PHONE}</strong>.
      </td></tr>
    `),
    text: `Hi ${name},\n\nThank you for applying to Improveasy. Unfortunately we are unable to approve your account at this time.\n\nIf you have any questions, please contact us at ${EMAIL} or call ${PHONE}.\n\nKind regards,\nThe Improveasy Team`,
  };
}

function messageNotificationEmail({ to, name }: Record<string, any>): Payload {
  return {
    to: [to],
    subject: 'You have a new message from Improveasy',
    html: wrapper('New Message', 'You have a new message waiting in the Improveasy app.', `
      <tr><td style="padding:0 40px 20px;font-size:16px;color:#374151;line-height:26px;">
        Hi <strong>${name}</strong>,
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:15px;color:#374151;line-height:26px;">
        You have a new message from the Improveasy team. Please open the app to read and respond.
      </td></tr>
      <tr><td style="padding:0 40px 32px;text-align:center;">
        <table cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
          <tr><td bgcolor="#C5F000" style="background-color:#C5F000;border-radius:8px;padding:14px 36px;">
            <span style="font-size:15px;font-weight:800;color:#0D1F3C;">View Message in App</span>
          </td></tr>
        </table>
      </td></tr>
    `),
    text: `Hi ${name},\n\nYou have a new message from the Improveasy team. Please open the app to read and respond.\n\nKind regards,\nThe Improveasy Team`,
  };
}

const BOOKING_META: Record<string, { title: string; icon: string; desc: string }> = {
  energy: {
    title: 'Free Energy Advisor Call',
    icon: '📞',
    desc: 'An Improveasy Energy Advisor will call you to discuss your Free Energy Report and help you save money on your bills.',
  },
  grant: {
    title: 'Free Grant Check Call',
    icon: '🎁',
    desc: 'A Grant Advisor will call you to explore all available government grants and funding for your recommended improvements.',
  },
  survey: {
    title: 'Free Property Survey',
    icon: '🔍',
    desc: 'An Improveasy surveyor will visit your property to assess and arrange installation of your recommended improvements.',
  },
};

function bookingConfirmationEmail({ to, clientName, bookingType, slotDay, slotTime }: Record<string, any>): Payload {
  const m = BOOKING_META[bookingType] ?? BOOKING_META.energy;
  const dateRow = slotDay ? `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-size:14px;color:#6b7280;">Date</td>
      <td style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-size:14px;font-weight:700;color:#111827;text-align:right;">${slotDay}</td>
    </tr>` : '';
  const timeRow = slotTime ? `
    <tr>
      <td style="padding:10px 0 0;font-size:14px;color:#6b7280;">Time</td>
      <td style="padding:10px 0 0;font-size:14px;font-weight:700;color:#111827;text-align:right;">${slotTime}</td>
    </tr>` : '';

  return {
    to: [to],
    subject: `${m.icon} Your ${m.title} is confirmed – Improveasy`,
    html: wrapper('Booking Confirmed! ' + m.icon, `Your ${m.title} has been booked.`, `
      <tr><td style="padding:0 40px 20px;font-size:16px;color:#374151;line-height:26px;">
        Hi <strong>${clientName}</strong>,
      </td></tr>
      <tr><td style="padding:0 40px 16px;font-size:15px;color:#374151;line-height:26px;">
        Your <strong>${m.title}</strong> has been confirmed:
      </td></tr>
      <tr><td style="padding:0 40px 24px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="background-color:#f8fafc;border-radius:10px;border:1px solid #e5e7eb;">
          <tr><td style="padding:20px 24px;">
            <table cellpadding="0" cellspacing="0" border="0" width="100%">
              <tr>
                <td style="padding-bottom:10px;border-bottom:1px solid #e5e7eb;font-size:14px;color:#6b7280;">Type</td>
                <td style="padding-bottom:10px;border-bottom:1px solid #e5e7eb;font-size:14px;font-weight:700;color:#111827;text-align:right;">${m.icon} ${m.title}</td>
              </tr>
              ${dateRow}${timeRow}
            </table>
          </td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:14px;color:#6b7280;line-height:24px;">${m.desc}</td></tr>
      <tr><td style="padding:0 40px 32px;font-size:14px;color:#6b7280;line-height:24px;">
        To reschedule or if you have any questions, contact us at
        <a href="mailto:${EMAIL}" style="color:#0D1F3C;font-weight:700;">${EMAIL}</a>
        or call <strong>${PHONE}</strong>.
      </td></tr>
    `),
    text: `Hi ${clientName},\n\nYour ${m.title} has been confirmed${slotDay ? ` for ${slotDay}` : ''}${slotTime ? ` at ${slotTime}` : ''}.\n\n${m.desc}\n\nTo reschedule, contact us at ${EMAIL} or call ${PHONE}.\n\nKind regards,\nThe Improveasy Team`,
  };
}

function ticketRaisedEmail({ to, userName, title, category }: Record<string, any>): Payload {
  return {
    to: [to],
    subject: 'We\'ve received your support ticket — Improveasy',
    html: wrapper('Support Ticket Received', 'Your support ticket has been received and our team will be in touch shortly.', `
      <tr><td style="padding:0 40px 20px;font-size:16px;color:#374151;line-height:26px;">
        Hi <strong>${userName}</strong>,
      </td></tr>
      <tr><td style="padding:0 40px 16px;font-size:15px;color:#374151;line-height:26px;">
        We've received your support ticket and our team will review it shortly. Here's a summary of what you submitted:
      </td></tr>
      <tr><td style="padding:0 40px 24px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"
          style="background-color:#f8fafc;border-radius:10px;border:1px solid #e5e7eb;">
          <tr><td style="padding:20px 24px;">
            <table cellpadding="0" cellspacing="0" border="0" width="100%">
              <tr>
                <td style="padding-bottom:10px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#6b7280;">Category</td>
                <td style="padding-bottom:10px;border-bottom:1px solid #e5e7eb;font-size:13px;font-weight:700;color:#111827;text-align:right;">${category}</td>
              </tr>
              <tr>
                <td style="padding-top:10px;font-size:13px;color:#6b7280;">Subject</td>
                <td style="padding-top:10px;font-size:13px;font-weight:700;color:#111827;text-align:right;">${title}</td>
              </tr>
            </table>
          </td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 40px 20px;font-size:14px;color:#6b7280;line-height:24px;">
        We aim to respond to all support tickets within 1 business day. You'll receive a notification in the app when we reply.
      </td></tr>
      <tr><td style="padding:0 40px 32px;font-size:14px;color:#6b7280;line-height:24px;">
        If your query is urgent, please call us on <strong style="color:#0D1F3C;">${PHONE}</strong>.
      </td></tr>
    `),
    text: `Hi ${userName},\n\nWe've received your support ticket (${category}: ${title}).\n\nOur team will review it shortly and respond within 1 business day. You'll receive a notification in the app when we reply.\n\nFor urgent queries, call us on ${PHONE}.\n\nKind regards,\nThe Improveasy Team`,
  };
}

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
          <p style="margin:0;font-size:11px;color:#9ca3af;">${PHONE} · ${EMAIL} · improveasy.com</p>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
