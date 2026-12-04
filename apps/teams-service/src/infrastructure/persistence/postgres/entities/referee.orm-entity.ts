import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('referees')
export class RefereeOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'referee_id' })
  id!: string;

  @Column({ length: 36, nullable: true, name: 'source_document_id' })
  sourceDocumentId?: string;

  @Column({
    name: 'federation_id',
    nullable: true,
    comment:
      'National federation (geography-service UUID). Nullable: e.g. CAF/FIFA referee lists are multi-country and may be registered without a single national federation.',
  })
  federationId?: string;

  @Column({
    name: 'user_id',
    nullable: true,
    comment: 'Cognito sub of the account that owns this profile (auth-service users.cognitoSub)',
  })
  userId?: string;

  @Column({ length: 75, name: 'first_name' })
  firstName!: string;

  @Column({ length: 75, name: 'last_name' })
  lastName!: string;

  @Column({ type: 'date', name: 'date_of_birth' })
  dateOfBirth!: Date;

  @Column({ length: 30, name: 'badge_type' })
  badgeType!: string;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @Column({ length: 3 })
  nationality!: string;

  @Column({ length: 100 })
  city!: string;

  @Column({ default: false, name: 'is_fifa_badge' })
  isFifaBadge!: boolean;

  @Column({ default: 1, name: 'referee_division' })
  refereeDivision!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
