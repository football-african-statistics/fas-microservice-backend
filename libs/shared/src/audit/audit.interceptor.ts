import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { from, Observable, throwError } from 'rxjs';
import { catchError, concatMap } from 'rxjs/operators';
import { AuditService, sanitizeAuditValue } from './audit.service';

/**
 * Audits authenticated GraphQL mutations in every microservice.
 *
 * Business handlers stay unchanged: the interceptor reads the authenticated
 * actor, the operation name and the scope resolved by EditorialScopeGuard.
 * Reads and public auth mutations are not audited here.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const gql = GqlExecutionContext.create(context);
    const info = gql.getInfo();
    const req = gql.getContext()?.req;
    const user = req?.user;
    if (info?.operation?.operation !== 'mutation' || !user?.sub) {
      return next.handle();
    }

    const action = info.fieldName ?? 'unknown';
    if (
      [
        'signIn',
        'signUp',
        'signUpConfirm',
        'refreshToken',
        'forgotPassword',
        'forgotPasswordConfirm',
        'verifyMfa',
        'verifyMfaSetup',
        'setupMfa',
      ].includes(action)
    ) {
      return next.handle();
    }

    const scope = req.editorialScope ?? {};
    const args = gql.getArgs() ?? {};
    const base = {
      actorSub: user.sub,
      actorEmail: user.email,
      actorRole: user.role ?? 'UNKNOWN',
      action,
      serviceName: process.env.SERVICE_NAME ?? 'unknown',
      entityType: scope.entityType,
      entityId: scope.entityId,
      countryCode: scope.countryCode,
      competitionId: scope.competitionId,
      payload: sanitizeAuditValue(args) as Record<string, unknown>,
    };

    return next.handle().pipe(
      // Persist the outbox row before emitting success to the caller. If the
      // durable write fails the client does not receive a silent success.
      concatMap((value) =>
        from(
          this.audit
            .record({ ...base, outcome: 'SUCCESS' })
            .then(() => value)
            .catch((error) => {
              throw new Error(`Audit persistence failed: ${error?.message ?? error}`);
            }),
        ),
      ),
      catchError((error) => {
        // Error/denial auditing is best-effort; the original error is kept.
        void this.audit
          .record({
            ...base,
            outcome: error?.status === 403 ? 'DENIED' : 'ERROR',
            errorMessage: String(error?.message ?? error).slice(0, 1000),
          })
          .catch(() => undefined);
        return throwError(() => error);
      }),
    );
  }
}
