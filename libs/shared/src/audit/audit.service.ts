import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository, IsNull, LessThanOrEqual } from 'typeorm';
import { AuditActionPayload } from '../events/event-types';
import { AuditOutboxOrmEntity } from './audit-outbox.orm-entity';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordconfirmation',
  'newpassword',
  'previouspassword',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'token',
  'secret',
  'authorization',
  'cookie',
  'credential',
  'credentials',
  'apikey',
  'privatekey',
]);

export function sanitizeAuditValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[truncated]';
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((item) => sanitizeAuditValue(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const normalizedKey = key.toLowerCase();
      const sensitive =
        SENSITIVE_KEYS.has(normalizedKey) ||
        /(?:password|token|secret|credential|apikey|privatekey)$/.test(normalizedKey);
      if (sensitive) {
        out[key] = '[redacted]';
      } else {
        out[key] = sanitizeAuditValue(child, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === 'string' && value.length > 2000) {
    return `${value.slice(0, 2000)}…`;
  }
  return value;
}

/**
 * Writes audit events to a local outbox first and delivers them to
 * auth-service in the background. Delivery is idempotent by event id.
 */
@Injectable()
export class AuditService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuditService.name);
  private timer?: NodeJS.Timeout;
  private flushing = false;

  constructor(
    @InjectRepository(AuditOutboxOrmEntity)
    private readonly outbox: Repository<AuditOutboxOrmEntity>,
    private readonly config?: ConfigService,
  ) {}

  onModuleInit() {
    // Polling keeps the delivery logic independent from the app's scheduler
    // setup. The interval is deliberately short: audit rows are low volume.
    this.timer = setInterval(() => void this.flush(), 3000);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async record(payload: AuditActionPayload): Promise<void> {
    const rowEventId = randomUUID();
    const row = this.outbox.create({
      eventId: rowEventId,
      payloadJson: sanitizeAuditValue({
        ...payload,
        eventId: rowEventId,
        occurredAt: new Date().toISOString(),
      }) as Record<string, unknown>,
      attempts: 0,
    });
    try {
      await this.outbox.save(row);
    } catch (error: any) {
      this.logger.error(`Audit outbox write failed: ${error.message}`);
      throw error;
    }
  }

  async flush(): Promise<void> {
    if (this.flushing) return;
    this.flushing = true;
    try {
      const rows = await this.outbox.find({
        where: [
          { publishedAt: IsNull(), nextAttemptAt: IsNull() },
          { publishedAt: IsNull(), nextAttemptAt: LessThanOrEqual(new Date()) },
        ],
        order: { createdAt: 'ASC' },
        take: 50,
      });
      if (rows.length === 0) return;

      const authUrl = this.authBaseUrl();
      const serviceToken = this.config?.get<string>('INTERNAL_AUDIT_TOKEN') ?? '';
      for (const row of rows) {
        try {
          const response = await fetch(`${authUrl}/internal/audit/events`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-internal-service': this.config?.get<string>('SERVICE_NAME') ?? 'unknown',
              ...(serviceToken ? { 'x-internal-token': serviceToken } : {}),
            },
            body: JSON.stringify({ events: [row.payloadJson] }),
            signal: AbortSignal.timeout(2500),
          });
          if (!response.ok) throw new Error(`auth-service HTTP ${response.status}`);
          row.publishedAt = new Date();
          row.lastError = undefined;
        } catch (error: any) {
          row.attempts += 1;
          row.lastError = String(error?.message ?? error).slice(0, 1000);
          const backoffSeconds = Math.min(300, 2 ** Math.min(row.attempts, 8));
          row.nextAttemptAt = new Date(Date.now() + backoffSeconds * 1000);
          this.logger.warn(`Audit delivery postponed: ${row.lastError}`);
        }
        await this.outbox.save(row);
      }
    } catch (error: any) {
      this.logger.warn(`Audit flush skipped: ${error.message}`);
    } finally {
      this.flushing = false;
    }
  }

  private authBaseUrl(): string {
    const explicit = this.config?.get<string>('AUTH_SERVICE_URL');
    if (explicit) return explicit.replace(/\/graphql\/?$/, '').replace(/\/$/, '');
    return 'http://localhost:3001';
  }
}
