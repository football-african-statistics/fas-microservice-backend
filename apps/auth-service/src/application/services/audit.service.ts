import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditActionPayload, sanitizeAuditValue } from '@fas/shared';
import { AuditLogOrmEntity } from '@infrastructure/persistence/postgres/entities/audit-log.orm-entity';
import { OutcomeType } from '@interfaces/graphql/types/outcome.type';

export interface AuditQueryFilters {
  page: number;
  limit: number;
  actorSub?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  outcome?: 'SUCCESS' | 'DENIED' | 'ERROR';
  countryCode?: string;
  competitionId?: string;
  from?: Date;
  to?: Date;
}

/** Central, append-only audit repository. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLogOrmEntity)
    private readonly repo: Repository<AuditLogOrmEntity>,
  ) {}

  async record(payload: AuditActionPayload): Promise<void> {
    try {
      if (payload.eventId) {
        const existing = await this.repo.findOne({ where: { eventId: payload.eventId } });
        if (existing) return;
      }
      await this.repo.save(
        this.repo.create({
          eventId: payload.eventId,
          actorSub: payload.actorSub,
          actorEmail: payload.actorEmail,
          actorRole: payload.actorRole,
          action: payload.action,
          serviceName: payload.serviceName,
          entityType: payload.entityType,
          entityId: payload.entityId,
          countryCode: payload.countryCode,
          competitionId: payload.competitionId,
          payloadJson: sanitizeAuditValue(payload.payload) as Record<string, unknown> | undefined,
          outcome: (payload.outcome as OutcomeType) ?? OutcomeType.SUCCESS,
          errorMessage: payload.errorMessage,
        }),
      );
    } catch (error: any) {
      // Two deliveries of the same event can race past the existence check.
      // The unique event_id makes the second insert harmless.
      if (
        error?.code === '23505' ||
        /uq_audit_logs_event_id|event_id.*unique/i.test(error?.message ?? '')
      ) {
        return;
      }
      this.logger.error(`Cannot persist audit action ${payload.action}: ${error.message}`);
      throw error;
    }
  }

  async query(filters: AuditQueryFilters) {
    const qb = this.repo.createQueryBuilder('a');
    if (filters.actorSub) qb.andWhere('a.actor_sub = :actorSub', { actorSub: filters.actorSub });
    if (filters.action) qb.andWhere('a.action = :action', { action: filters.action });
    if (filters.entityType)
      qb.andWhere('a.entity_type = :entityType', { entityType: filters.entityType });
    if (filters.entityId) qb.andWhere('a.entity_id = :entityId', { entityId: filters.entityId });
    if (filters.outcome) qb.andWhere('a.outcome = :outcome', { outcome: filters.outcome });
    if (filters.countryCode)
      qb.andWhere('a.country_code = :countryCode', {
        countryCode: filters.countryCode.toUpperCase(),
      });
    if (filters.competitionId)
      qb.andWhere('a.competition_id = :competitionId', {
        competitionId: filters.competitionId,
      });
    if (filters.from) qb.andWhere('a.created_at >= :from', { from: filters.from });
    if (filters.to) qb.andWhere('a.created_at <= :to', { to: filters.to });

    const [items, total] = await qb
      .orderBy('a.created_at', 'DESC')
      .skip((filters.page - 1) * filters.limit)
      .take(filters.limit)
      .getManyAndCount();

    return { items, total, page: filters.page, limit: filters.limit };
  }
}
