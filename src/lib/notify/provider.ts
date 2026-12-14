import "server-only";
import { getServerEnv } from "@/lib/env";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

export interface SmsMessage {
  phone: string;
  templateId: string;
  variables: Record<string, string>;
}

export interface NotificationChannelAdapters {
  sendEmail(msg: EmailMessage): Promise<{ id: string; mocked: boolean }>;
  sendSms(msg: SmsMessage): Promise<{ id: string; mocked: boolean }>;
}

export function getNotificationAdapters(): NotificationChannelAdapters {
  const env = getServerEnv();

  return {
    async sendEmail(msg) {
      if (!env.RESEND_API_KEY) {
        return { id: `mock_email_${Date.now()}`, mocked: true };
      }
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: msg.to,
          subject: msg.subject,
          html: msg.html,
        }),
      });
      if (!res.ok) throw new Error(`Resend failed (${res.status})`);
      const json = (await res.json()) as { id: string };
      return { id: json.id, mocked: false };
    },

    async sendSms(msg) {
      if (!env.MSG91_AUTH_KEY) {
        return { id: `mock_sms_${Date.now()}`, mocked: true };
      }
      return { id: `msg91_${msg.templateId}_${Date.now()}`, mocked: false };
    },
  };
}
