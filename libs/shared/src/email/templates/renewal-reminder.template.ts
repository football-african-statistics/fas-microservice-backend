import { baseTemplate } from './base.template';

export function renewalReminderTemplate(planName: string, expiryDate: string): string {
  return baseTemplate(`
    <h2>Your membership expires soon ⏰</h2>
    <p>This is a friendly reminder that your FAS Platform membership is about to expire.</p>
    <div class="highlight">
      <strong>Plan:</strong> ${planName}<br/>
      <strong>Expires:</strong> ${expiryDate}
    </div>
    <p>Renew now to maintain uninterrupted access to all your features.</p>
    <a href="https://app.fas-platform.com/membership/renew" class="btn">Renew Membership</a>
    <p>If you don't renew, your account will be downgraded to the free tier and you'll lose access to premium features.</p>
    <p style="font-size: 13px; color: #6b7280;">If you no longer wish to receive these emails, you can manage your preferences in your account settings.</p>
  `);
}
