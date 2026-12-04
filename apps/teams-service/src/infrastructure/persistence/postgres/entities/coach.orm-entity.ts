import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { TeamOrmEntity } from './team.orm-entity';
import { CoachHistoryOrmEntity } from './coach-history.orm-entity';

@Entity('coach')
export class CoachOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'coach_id' })
  id!: string;

  @Column({ length: 36, nullable: true, name: 'source_document_id' })
  sourceDocumentId?: string;

  @ManyToOne('TeamOrmEntity', { nullable: true })
  @JoinColumn({ name: 'current_team_id' })
  currentTeam?: Relation<TeamOrmEntity>;

  @Column({ name: 'current_team_id', nullable: true })
  currentTeamId?: string;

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

  @Column({ length: 3 })
  nationality!: string;

  @Column('text', { array: true })
  languages!: string[];

  @Column({ length: 50, name: 'license_type' })
  licenseType!: string;

  @Column({ type: 'date', nullable: true, name: 'contract_until' })
  contractUntil?: Date;

  @Column({ length: 150, nullable: true, name: 'assistant_name' })
  assistantName?: string;

  @OneToMany(() => CoachHistoryOrmEntity, (history) => history.coach)
  history!: CoachHistoryOrmEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
