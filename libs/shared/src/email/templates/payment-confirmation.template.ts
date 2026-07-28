import { baseTemplate } from './base.template';

export function paymentConfirmationTemplate(
  planName: string,
  amount: number,
  currency: string,
  invoiceNumber?: string,
): string {
  return baseTemplate(`
    <h2>Payment Confirmed ✓</h2>
    <p>We have successfully received your payment.</p>
    <div class="highlight">
      <strong>Plan:</strong> ${planName}<br/>
      <strong>Amount:</strong> ${currency} ${amount.toFixed(2)}<br/>
      ${invoiceNumber ? `<strong>Invoice:</strong> ${invoiceNumber}<br/>` : ''}
      <strong>Date:</strong> ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
    </div>
    <p>Your membership is now active. You can access all features included in your plan.</p>
    <a href="https://app.fas-platform.com/dashboard" class="btn">Access Platform</a>
    <p style="font-size: 13px; color: #6b7280;">If you did not make this payment, please contact us immediately at <a href="mailto:support@fas-platform.com">support@fas-platform.com</a></p>
  `);
}
