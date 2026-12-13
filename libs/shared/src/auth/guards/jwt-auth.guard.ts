import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthoritativeAccessService } from '../access/authoritative-access.service';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly access?: AuthoritativeAccessService) {
    super();
  }

  getRequest(context: ExecutionContext) {
    const ctx = GqlExecutionContext.create(context);
    return ctx.getContext().req || context.switchToHttp().getRequest();
  }

  /**
   * A valid Cognito signature is not enough: the auth-service snapshot must
   * still exist, match the current authorization epoch and not be suspended.
   * This closes the gap for routes that only use JwtAuthGuard.
   */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const authenticated = (await super.canActivate(context)) as boolean;
    if (!authenticated) return false;
    const req = this.getRequest(context);
    const user = req?.user;
    if (!user?.sub) throw new UnauthorizedException('Authenticated user required');

    // The self-access query rebuilds the authoritative snapshot from the
    // database and returns empty roles for suspended users. It must be
    // reachable with a valid identity even if the previous snapshot expired;
    // otherwise a legitimate privileged user could never recover the UI.
    const operationName = GqlExecutionContext.create(context).getInfo?.()?.fieldName;
    if (operationName === 'myEditorAccess') return true;

    // Privileged/editorial identities must always be backed by the current
    // server-side snapshot. Regular users keep their existing personal-area
    // access; the RolesGuard still fails closed for any privileged mutation.
    const privileged = new Set([
      'SUPER_ADMIN',
      'ADMIN',
      'OPERATOR',
      'EDITOR_COUNTRY',
      'EDITOR_LEAGUE',
    ]);
    if (privileged.has(user.role) && !(await this.access?.isUsable(user.sub))) {
      throw new UnauthorizedException('User access is revoked or suspended');
    }
    return true;
  }
}
