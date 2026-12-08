import { ConfigService } from '@nestjs/config';
import { cognitoJwtOptions } from './jwt.strategy';

jest.mock('jwks-rsa');

describe('cognitoJwtOptions', () => {
  const configWith = (values: Record<string, string>) =>
    ({ get: (key: string) => values[key] }) as unknown as ConfigService;

  it('usa AWS_COGNITO_REGION aunque el servicio no tenga AWS_REGION', () => {
    const options = cognitoJwtOptions(
      configWith({
        AWS_COGNITO_REGION: 'eu-west-3',
        COGNITO_USER_POOL_ID: 'eu-west-3_test',
      }),
    );

    expect(options.issuer).toBe('https://cognito-idp.eu-west-3.amazonaws.com/eu-west-3_test');
    expect(options.jwksUri).toBe(
      'https://cognito-idp.eu-west-3.amazonaws.com/eu-west-3_test/.well-known/jwks.json',
    );
  });

  it('usa AWS_REGION cuando no hay región específica de Cognito', () => {
    const options = cognitoJwtOptions(
      configWith({
        AWS_REGION: 'eu-west-3',
        COGNITO_USER_POOL_ID: 'eu-west-3_test',
      }),
    );

    expect(options.issuer).toBe('https://cognito-idp.eu-west-3.amazonaws.com/eu-west-3_test');
  });
});
