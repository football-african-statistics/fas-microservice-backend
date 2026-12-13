import { Body, Controller, Headers, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditActionPayload } from '@fas/shared';
import { AuditService } from '@application/services/audit.service';

interface AuditBatchBody {
  events: AuditActionPayload[];
}

/**
 * Internal audit sink. Not exposed through the public GraphQL gateway.
 * Service authentication is mandatory in production.
 */
@Controller('internal/audit')
export class InternalAuditController {
  constructor(
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  @Post('events')
  @HttpCode(202)
  async ingest(
    @Headers('x-internal-token') token: string | undefined,
    @Headers('x-internal-service') service: string | undefined,
    @Body() body: AuditBatchBody,
  ) {
    const expected = this.config.get<string>('INTERNAL_AUDIT_TOKEN');
    const nodeEnv = this.config.get<string>('NODE_ENV') ?? 'development';
    // Deny by default in every real environment: only explicit tests may run
    // without a shared service credential.
    if (!expected && nodeEnv !== 'test') {
      throw new UnauthorizedException('INTERNAL_AUDIT_TOKEN is not configured');
    }
    if (expected && token !== expected) {
      throw new UnauthorizedException('Invalid internal service credential');
    }
    if (!Array.isArray(body?.events) || body.events.length === 0) {
      return { accepted: 0 };
    }
    for (const event of body.events.slice(0, 100)) {
      await this.audit.record({
        ...event,
        serviceName: event.serviceName || service || 'unknown',
      });
    }
    return { accepted: Math.min(body.events.length, 100) };
  }
}
