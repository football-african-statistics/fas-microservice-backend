import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { passportJwtSecret } from 'jwks-rsa';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

/** Configuración pura de Cognito: fácil de verificar sin registrar Passport. */
export function cognitoJwtOptions(config: ConfigService) {
  // Cognito puede vivir en una región distinta del resto de AWS. Usar
  // AWS_COGNITO_REGION es imprescindible para servicios sin AWS_REGION:
  // con el fallback a us-east-1 los tokens reales de eu-west-3 se rechazan.
  const region =
    config.get<string>('AWS_COGNITO_REGION') || config.get<string>('AWS_REGION') || 'us-east-1';
  const userPoolId = config.get<string>('COGNITO_USER_POOL_ID');
  const issuer = `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`;
  return {
    region,
    userPoolId,
    issuer,
    jwksUri: `${issuer}/.well-known/jwks.json`,
  };
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    const { jwksUri, issuer } = cognitoJwtOptions(config);
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKeyProvider: passportJwtSecret({ jwksUri, cache: true, rateLimit: true }),
      issuer,
      algorithms: ['RS256'],
    });
  }

  validate(payload: any): JwtPayload {
    return {
      sub: payload.sub,
      email: payload.email || payload['cognito:username'],
      role: payload['custom:role'] || 'VIEWER',
      permissions: [],
    };
  }
}
