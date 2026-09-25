import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { MatchOrmEntity } from './match.orm-entity';

/**
 * A player's participation in a specific match (from a MATCH_SHEET / feuille de
 * match). Unlike a squad roster, this is a permanent fact of one match: who was
 * a starter / substitute / goalkeeper / captain, with their shirt number.
 *
 * playerId and teamId are plain cross-service UUIDs (teams-service), resolved by
 * the frontend during review — same pattern as MatchEvent.
 */
@Entity('match_lineups')
export class MatchLineupOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'lineup_id' })
  id!: string;

  @ManyToOne(() => MatchOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match!: MatchOrmEntity;

  @Column({ name: 'match_id' })
  matchId!: string;

  @Column({ name: 'team_id' })
  teamId!: string;

  @Column({ name: 'player_id', nullable: true })
  playerId?: string;

  @Column({
    length: 150,
    name: 'player_name',
    nullable: true,
    comment: 'Raw name from the sheet when player_id is unresolved',
  })
  playerName?: string;

  @Column({
    length: 20,
    comment: 'STARTER | SUBSTITUTE',
    default: 'STARTER',
  })
  role!: string;

  @Column({ name: 'shirt_number', nullable: true })
  shirtNumber?: number;

  @Column({ name: 'is_captain', default: false })
  isCaptain!: boolean;

  @Column({ name: 'is_goalkeeper', default: false })
  isGoalkeeper!: boolean;

  @Column({
    type: 'int',
    name: 'minute_on',
    nullable: true,
    comment: 'Minute the player entered the pitch (starter = 0)',
  })
  minuteOn?: number;

  @Column({
    type: 'int',
    name: 'minute_off',
    nullable: true,
    comment: 'Minute the player left the pitch (null = played to the final whistle)',
  })
  minuteOff?: number;

  @Column({
    type: 'int',
    name: 'minutes_played',
    nullable: true,
    comment: 'Total minutes played, computed from minute_on/minute_off and match duration',
  })
  minutesPlayed?: number;

  @CreateDateColumn()
  createdAt!: Date;
}
