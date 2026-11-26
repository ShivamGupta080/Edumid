/**
 * Outbound messaging ports. No real provider is wired in M1 — tests inject
 * no-op transports, dev logs to console. Never log OTP codes in production.
 */
export interface Mailer {
  sendEmail(to: string, subject: string, body: string): Promise<void>;
}

export interface Sms {
  sendSms(to: string, body: string): Promise<void>;
}

export class ConsoleMailer implements Mailer {
  async sendEmail(to: string, subject: string, body: string): Promise<void> {
    // eslint-disable-next-line no-console
    console.log(`[mailer:dev] to=${to} subject="${subject}"`);
  }
}

export class ConsoleSms implements Sms {
  async sendSms(to: string, body: string): Promise<void> {
    // eslint-disable-next-line no-console
    console.log(`[sms:dev] to=${to}`);
  }
}
