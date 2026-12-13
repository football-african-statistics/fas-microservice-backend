import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserOrmEntity } from './user.orm-entity';

export enum UserScopeType {
  COUNTRY = 'COUNTRY',
  LEAGUE = 'LEAGUE',
}

/**
 * Editorial scope assigned to a user. A scope is always explicit: country
 * scopes use an ISO alpha-2 code; league scopes use a competitions-service
 * competition UUID. No role is allowed to infer a scope from its name.
 */
@Entity('user_scopes')
@Index('idx_user_scopes_user', ['userId'])
@Index('idx_user_scopes_country', ['countryCode'])
@Index('idx_user_scopes_competition', ['competitionId'])
@Index('uq_user_scope_country', ['userId', 'countryCode'], {
  unique: true,
  where: "scope_type = 'COUNTRY'",
})
@Index('uq_user_scope_league', ['userId', 'competitionId'], {
  unique: true,
  where: "scope_type = 'LEAGUE'",
})
@Check(
  'chk_user_scope_target',
  `(scope_type = 'COUNTRY' AND country_code IS NOT NULL AND competition_id IS NULL) OR (scope_type = 'LEAGUE' AND competition_id IS NOT NULL AND country_code IS NULL)`,
)
export class UserScopeOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'user_scope_id' })
  id!: string;

  @ManyToOne(() => UserOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserOrmEntity;

  @Column({ name: 'user_id' })
  userId!: string;

  @Column({ name: 'scope_type', length: 20 })
  scopeType!: UserScopeType;

  @Column({ name: 'country_code', length: 2, nullable: true })
  countryCode?: string;

  /** Logical FK to competitions-service (cross-service, no physical FK). */
  @Column({ name: 'competition_id', type: 'uuid', nullable: true })
  competitionId?: string;

  /** Cognito sub of the administrator who assigned the scope. */
  @Column({ name: 'assigned_by', length: 128 })
  assignedBy!: string;

  @CreateDateColumn({ name: 'assigned_at' })
  assignedAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
