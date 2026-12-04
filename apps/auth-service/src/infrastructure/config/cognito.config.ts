import { registerAs } from '@nestjs/config';

export default registerAs('cognito', () => ({
  userPoolId: process.env.COGNITO_USER_POOL_ID!,
  clientId: process.env.COGNITO_CLIENT_ID!,
  clientSecret: process.env.COGNITO_CLIENT_SECRET!,
  region: process.env.AWS_COGNITO_REGION || 'eu-west-3',
}));
