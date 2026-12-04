import { baseTemplate } from './base.template';

export function welcomeTemplate(planName: string): string {
  return baseTemplate(`
    <h2>Welcome to FAS Platform! 🌍</h2>
    <p>Thank you for joining the definitive big data platform for professional African football.</p>
    <div class="highlight">
      <strong>Your Plan:</strong> ${planName}<br/>
      <strong>Status:</strong> Active ✓
    </div>
    <p>You now have access to all the features included in your membership. Start exploring:</p>
    <a href="https://app.fas-platform.com/dashboard" class="btn">Go to Dashboard</a>
    <p>If you haven't set a password yet, use the "Forgot Password" option on the login page to create one with your registered email.</p>
    <p>Need help? Contact us at <a href="mailto:support@fas-platform.com">support@fas-platform.com</a></p>
  `);
}
