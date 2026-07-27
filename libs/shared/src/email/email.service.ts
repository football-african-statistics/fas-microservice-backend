import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly ses: SESClient;
  private readonly fromAddress: string;

  constructor(private readonly config: ConfigService) {
    this.ses = new SESClient({
      region: this.config.get('AWS_REGION', 'eu-west-3'),
      credentials: {
        accessKeyId: this.config.get('AWS_SES_ACCESS_KEY_ID') || this.config.get('AWS_ACCESS_KEY_ID', ''),
        secretAccessKey: this.config.get('AWS_SES_SECRET_ACCESS_KEY') || this.config.get('AWS_SECRET_ACCESS_KEY', ''),
      },
    });
    this.fromAddress = this.config.get('SES_FROM_ADDRESS', 'noreply@fas-platform.com');
  }

  async send(options: SendEmailOptions): Promise<boolean> {
    const recipients = Array.isArray(options.to) ? options.to : [options.to];

    try {
      await this.ses.send(
        new SendEmailCommand({
          Source: this.fromAddress,
          Destination: { ToAddresses: recipients },
          Message: {
            Subject: { Data: options.subject, Charset: 'UTF-8' },
            Body: {
              Html: { Data: options.html, Charset: 'UTF-8' },
              ...(options.text ? { Text: { Data: options.text, Charset: 'UTF-8' } } : {}),
            },
          },
        }),
      );
      this.logger.log(`Email sent to ${recipients.join(', ')}: ${options.subject}`);
      return true;
    } catch (error: any) {
      this.logger.error(`Failed to send email to ${recipients.join(', ')}: ${error.message}`);
      return false;
    }
  }

  async sendWelcome(email: string, planName: string): Promise<boolean> {
    return this.send({
      to: email,
      subject: 'Welcome to Football African Statistics',
      html: `
        <h2>Welcome to FAS Platform! 🌍⚽</h2>
        <p>Your membership <strong>${planName}</strong> is now active.</p>
        <p>You can now access the platform with your registered email.</p>
        <p>If you haven't set a password yet, use the "Forgot Password" option to create one.</p>
        <br/>
        <p>— The FAS Team</p>
      `,
    });
  }

  async sendRenewalReminder(email: string, planName: string, expiryDate: string): Promise<boolean> {
    return this.send({
      to: email,
      subject: 'Your FAS membership expires soon',
      html: `
        <h2>Membership Renewal Reminder</h2>
        <p>Your <strong>${planName}</strong> membership expires on <strong>${expiryDate}</strong>.</p>
        <p>Renew now to keep your access.</p>
        <p><a href="https://app.fas-platform.com/membership">Renew Membership</a></p>
        <br/>
        <p>— The FAS Team</p>
      `,
    });
  }

  async sendPaymentConfirmation(email: string, planName: string, amount: number, currency: string): Promise<boolean> {
    return this.send({
      to: email,
      subject: 'Payment confirmed — FAS Membership',
      html: `
        <h2>Payment Confirmed ✓</h2>
        <p>We received your payment of <strong>${currency} ${amount.toFixed(2)}</strong> for the <strong>${planName}</strong> plan.</p>
        <p>Your membership is now active.</p>
        <br/>
        <p>— The FAS Team</p>
      `,
    });
  }
}
