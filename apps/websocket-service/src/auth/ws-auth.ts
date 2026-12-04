import { ForbiddenException, Logger } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { JwksClient } from 'jwks-rsa';

/** Usuario autenticado de una conexión WebSocket (mismo shape que el JwtStrategy compartido). */
export interface WsUser {
  sub: string;
  email?: string;
  role: string;
}

/** Contexto GraphQL de una operación sobre WebSocket. `user` es null si la conexión es anónima. */
export interface WsContext {
  user: WsUser | null;
}

/** Roles con acceso a los streams de administración (mismos que las mutations de media e ingesta). */
export const ADMIN_ROLES = ['SUPER_ADMIN', 'CLUB_ADMIN'];

/**
 * Verifica JWT de Cognito con las mismas reglas que el JwtStrategy de @fas/shared:
 * firma RS256 contra la JWKS del user pool, issuer del pool y expiración.
 * Si falta COGNITO_USER_POOL_ID queda deshabilitado: ningún token se acepta y
 * todas las conexiones son anónimas (falla cerrado para los streams protegidos).
 */
export class WsTokenVerifier {
  private readonly logger = new Logger(WsTokenVerifier.name);
  private readonly client?: JwksClient;
  private readonly issuer?: string;

  constructor(region: string, userPoolId?: string) {
    if (!userPoolId) {
      this.logger.warn(
        'COGNITO_USER_POOL_ID no configurado: los tokens WebSocket no se validan y ' +
          'todas las conexiones se tratan como anónimas.',
      );
      return;
    }
    this.issuer = `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`;
    this.client = new JwksClient({
      jwksUri: `${this.issuer}/.well-known/jwks.json`,
      cache: true,
      rateLimit: true,
    });
  }

  get enabled(): boolean {
    return Boolean(this.client);
  }

  verify(token: string): Promise<WsUser> {
    const client = this.client;
    if (!client) return Promise.reject(new Error('Token verification disabled'));

    const getKey: jwt.GetPublicKeyOrSecret = (header, callback) => {
      if (!header.kid) return callback(new Error('Token without kid'));
      client
        .getSigningKey(header.kid)
        .then((key) => callback(null, key.getPublicKey()))
        .catch((err: Error) => callback(err));
    };

    return new Promise((resolve, reject) => {
      jwt.verify(token, getKey, { algorithms: ['RS256'], issuer: this.issuer }, (err, decoded) => {
        if (err || !decoded || typeof decoded === 'string') {
          return reject(err ?? new Error('Invalid token payload'));
        }
        const p = decoded as Record<string, unknown>;
        if (typeof p.sub !== 'string') return reject(new Error('Token without sub'));
        resolve({
          sub: p.sub,
          email: (p.email as string) || (p['cognito:username'] as string) || undefined,
          role: (p['custom:role'] as string) || 'VIEWER',
        });
      });
    });
  }
}

/** Extrae el token de connectionParams.Authorization (acepta "Bearer x" o el token solo). */
export function extractBearerToken(params: unknown): string | undefined {
  if (!params || typeof params !== 'object') return undefined;
  const p = params as Record<string, unknown>;
  const raw = p.Authorization ?? p.authorization;
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const value = raw.trim();
  return /^Bearer\s+/i.test(value) ? value.replace(/^Bearer\s+/i, '').trim() : value;
}

export function isAdmin(user: WsUser | null | undefined): boolean {
  return Boolean(user && ADMIN_ROLES.includes(user.role));
}

/** Lanza Forbidden si el usuario de la conexión no tiene rol de administración. */
export function assertAdmin(ctx: WsContext | undefined, what: string): void {
  if (!isAdmin(ctx?.user)) {
    throw new ForbiddenException(
      `${what} requiere una sesión válida con rol ${ADMIN_ROLES.join(' o ')}.`,
    );
  }
}
