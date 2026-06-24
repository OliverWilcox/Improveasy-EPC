import { supabase } from './supabase';

type EnergyReportPayload      = { type: 'energy_report'; to: string; clientName: string; reportHtml: string; pdfBase64?: string };
type ApprovalPayload          = { type: 'approval'; to: string; name: string; firstName?: string; referrerCode?: string };
type DeclinePayload           = { type: 'decline';              to: string; name: string };
type MessageNotificationPayload = { type: 'message_notification'; to: string; name: string };
type BookingConfirmationPayload = {
  type: 'booking_confirmation';
  to: string;
  clientName: string;
  bookingType: 'energy' | 'grant' | 'survey';
  slotDay?: string;
  slotTime?: string;
};
type TicketRaisedPayload = {
  type: 'ticket_raised';
  to: string;
  userName: string;
  title: string;
  category: string;
};

type EmailPayload =
  | EnergyReportPayload
  | ApprovalPayload
  | DeclinePayload
  | MessageNotificationPayload
  | BookingConfirmationPayload
  | TicketRaisedPayload;

export async function sendEmail(payload: EmailPayload): Promise<void> {
  const { error } = await supabase.functions.invoke('send-email', { body: payload });
  if (error) console.warn('[email] send failed:', error.message);
}
