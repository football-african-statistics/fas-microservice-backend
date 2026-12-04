import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { FixtureOrmEntity } from './fixture.orm-entity';

@Entity('matches')
export class MatchOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'match_id' })
  id!: string;

  @Column({ length: 36, nullable: true, name: 'source_document_id' })
  sourceDocumentId?: string;

  @ManyToOne(() => FixtureOrmEntity)
  @JoinColumn({ name: 'fixture_id' })
  fixture!: FixtureOrmEntity;

  @Column({ name: 'fixture_id' })
  fixtureId!: string;

  @Column({ name: 'home_team_id' })
  homeTeamId!: string;

  @Column({ name: 'away_team_id' })
  awayTeamId!: string;

  @Column({ name: 'stadium_id', nullable: true })
  stadiumId?: string;

  @Column({ name: 'referee_id', nullable: true })
  refereeId?: string;

  @Column({ type: 'timestamptz', name: 'kick_off', nullable: true })
  kickOff?: Date;

  @Column({ type: 'int', name: 'home_score', nullable: true })
  homeScore?: number;

  @Column({ type: 'int', name: 'away_score', nullable: true })
  awayScore?: number;

  @Column({
    type: 'int',
    name: 'home_score_et',
    nullable: true,
    comment: 'Home goals in extra time',
  })
  homeScoreEt?: number;

  @Column({
    type: 'int',
    name: 'away_score_et',
    nullable: true,
    comment: 'Away goals in extra time',
  })
  awayScoreEt?: number;

  @Column({
    type: 'int',
    name: 'home_penalties',
    nullable: true,
    comment: 'Home penalty shootout goals',
  })
  homePenalties?: number;

  @Column({
    type: 'int',
    name: 'away_penalties',
    nullable: true,
    comment: 'Away penalty shootout goals',
  })
  awayPenalties?: number;

  @Column({
    length: 20,
    default: 'SCHEDULED',
    comment: 'SCHEDULED | LIVE | FINISHED | POSTPONED | CANCELLED',
  })
  status!: string;

  @Column({ type: 'int', nullable: true, name: 'attendance' })
  attendance?: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
