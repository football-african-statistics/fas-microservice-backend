export function baseTemplate(content: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FAS Platform</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f4f4f7; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .wrapper { width: 100%; padding: 40px 0; background-color: #f4f4f7; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
    .header { background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); padding: 32px 40px; text-align: center; }
    .header img { height: 40px; }
    .header h1 { color: #ffffff; margin: 12px 0 0; font-size: 20px; font-weight: 600; letter-spacing: 0.5px; }
    .body { padding: 40px; color: #333333; line-height: 1.6; font-size: 15px; }
    .body h2 { color: #1a1a2e; margin-top: 0; font-size: 22px; }
    .body p { margin: 0 0 16px; }
    .highlight { background: #f0f9ff; border-left: 4px solid #2563eb; padding: 16px 20px; border-radius: 0 6px 6px 0; margin: 20px 0; }
    .btn { display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 6px; font-weight: 600; font-size: 14px; margin: 20px 0; }
    .btn:hover { background: #1d4ed8; }
    .footer { padding: 24px 40px; background: #f9fafb; text-align: center; font-size: 12px; color: #6b7280; border-top: 1px solid #e5e7eb; }
    .footer a { color: #2563eb; text-decoration: none; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <h1>⚽ Football African Statistics</h1>
      </div>
      <div class="body">
        ${content}
      </div>
      <div class="footer">
        <p>© ${new Date().getFullYear()} FAS Platform Ltd. All rights reserved.</p>
        <p><a href="https://app.fas-platform.com">fas-platform.com</a> · <a href="https://app.fas-platform.com/support">Support</a></p>
      </div>
    </div>
  </div>
</body>
</html>`;
}
