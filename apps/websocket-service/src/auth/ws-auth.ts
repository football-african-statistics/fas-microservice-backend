import { ForbiddenException, Logger } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { JwksClient } from 'jwks-rsa';
import { AuthoritativeAccessService } from '@fas/shared';

/** Usuario autenticado de una conexión WebSocket (mismo shape que el JwtStrategy compartido). */
export interface WsUser {
  sub: string;
  email?: string;
  /** Primary role from the authoritative access snapshot (display only). */
  role: string;
  /** Roles from auth-service; never taken from the client or the JWT claim. */
  roles: string[];
  suspended?: boolean;
}

/** Contexto GraphQL de una operación sobre WebSocket. `user` es null si la conexión es anónima. */
export interface WsContext {
  user: WsUser | null;
}

/**
 * Roles con acceso a los streams globales de administración. Los editores
 * acotados y los roles legacy no pueden suscribirse a ingesta/media global.
 */
export const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'OPERATOR'];

const ROLE_PRECEDENCE = [
  'SUPER_ADMIN',
  'ADMIN',
  'OPERATOR',
  'EDITOR_COUNTRY',
  'EDITOR_LEAGUE',
  'CLUB_ADMIN',
  'COACH',
  'REFEREE',
  'PREMIUM',
  'PUBLIC',
];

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
  private readonly testSecret?: string;

  constructor(
    region: string,
    userPoolId?: string,
    private readonly access?: AuthoritativeAccessService,
  ) {
    // Integration tests may run without Cognito/Redis by using an HMAC secret.
    // This path is hard-disabled outside NODE_ENV=test so production can never
    // accept a token signed with a shared test secret.
    if (process.env.NODE_ENV === 'test' && process.env.WS_AUTH_TEST_SECRET) {
      this.testSecret = process.env.WS_AUTH_TEST_SECRET;
      this.logger.warn('WebSocket test authentication enabled (NODE_ENV=test)');
      return;
    }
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
    return Boolean(this.client || this.testSecret);
  }

  verify(token: string): Promise<WsUser> {
    if (this.testSecret) {
      return this.verifyTestToken(token);
    }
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
        const sub = p.sub;
        const email = (p.email as string) || (p['cognito:username'] as string) || undefined;
        void this.resolveAccess(sub, email).then(resolve, reject);
      });
    });
  }

  /**
   * HMAC verification for integration tests. Only reachable when the verifier
   * was constructed in NODE_ENV=test with WS_AUTH_TEST_SECRET set.
   * The payload must carry sub and a roles array; no production claims are
   * inferred from it.
   */
  private verifyTestToken(token: string): Promise<WsUser> {
    try {
      const decoded = jwt.verify(token, this.testSecret!, {
        algorithms: ['HS256'],
      }) as Record<string, unknown>;
      const sub = typeof decoded.sub === 'string' ? decoded.sub : null;
      if (!sub) throw new Error('Token without sub');
      const roles = Array.isArray(decoded.roles)
        ? decoded.roles.filter((role): role is string => typeof role === 'string')
        : [];
      return Promise.resolve({
        sub,
        email: typeof decoded.email === 'string' ? decoded.email : undefined,
        role: roles[0] ?? 'PUBLIC',
        roles,
      });
    } catch (error) {
      return Promise.reject(error);
    }
  }

  private async resolveAccess(sub: string, email?: string): Promise<WsUser> {
    const access = await this.access?.getAccess(sub);
    if (!access || access.suspended) {
      throw new Error('User access is revoked, expired or not provisioned');
    }
    const roles = access.roles ?? [];
    const role =
      ROLE_PRECEDENCE.find((candidate) => roles.includes(candidate)) ?? roles[0] ?? 'PUBLIC';
    return { sub, email, role, roles, suspended: access.suspended };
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
  if (!user || user.suspended) return false;
  return (user.roles ?? []).some((role) => ADMIN_ROLES.includes(role));
}

/** Lanza Forbidden si el usuario de la conexión no tiene rol de administración. */
export function assertAdmin(ctx: WsContext | undefined, what: string): void {
  if (!isAdmin(ctx?.user)) {
    throw new ForbiddenException(
      `${what} requiere una sesión válida con rol ${ADMIN_ROLES.join(' o ')}.`,
    );
  }
}

/**
 * Re-checks the authoritative access snapshot every time an event is about to
 * be emitted. A subscription created while the user was an admin must stop
 * receiving data as soon as the role is revoked or the account is suspended.
 */
/**
 * Revalidates that the connected user still has a usable authoritative
 * account. Used for streams that are not admin-only (in-app notifications)
 * so suspension/deletion stops delivery on the next event.
 */
export async function assertCurrentUser(
  access: AuthoritativeAccessService | undefined,
  ctx: WsContext | undefined,
  what: string,
): Promise<void> {
  const sub = ctx?.user?.sub;
  if (!sub || !(await access?.isUsable(sub))) {
    throw new ForbiddenException(`${what}: user access is revoked or suspended`);
  }
}

export async function assertCurrentAdmin(
  access: AuthoritativeAccessService | undefined,
  ctx: WsContext | undefined,
  what: string,
): Promise<void> {
  const sub = ctx?.user?.sub;
  if (!sub || !(await access?.isUsable(sub))) {
    throw new ForbiddenException(`${what}: user access is revoked or suspended`);
  }
  const current = await access?.getAccess(sub);
  if (!current || current.suspended || !isAdmin({ ...ctx!.user!, roles: current.roles })) {
    throw new ForbiddenException(`${what}: user is no longer an administrator`);
  }
}

/** Wraps an async iterator so every yielded event revalidates authorization. */
export function guardAsyncIterator<T>(
  iterator: AsyncIterator<T>,
  assertCurrent: () => Promise<void>,
): AsyncIterableIterator<T> {
  return {
    [Symbol.asyncIterator]() {
      return this;
    },
    async next(): Promise<IteratorResult<T>> {
      await assertCurrent();
      return iterator.next();
    },
    async return(): Promise<IteratorResult<T>> {
      return iterator.return?.() ?? { value: undefined as T, done: true };
    },
    async throw(error?: unknown): Promise<IteratorResult<T>> {
      return iterator.throw?.(error) ?? { value: undefined as T, done: true };
    },
  } as AsyncIterableIterator<T>;
}
