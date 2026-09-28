import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { SquadCallUpPlayerOrmEntity } from './squad-call-up-player.orm-entity';

/**
 * A curated national-team call-up (convocatoria). Unlike `nationalTeamSquad`
 * (which is derived from historical caps), a call-up is an explicit, editable
 * list a manager assembles and then PUBLISHES. teamId references a national team
 * in this service (a team with isNationalTeam = true).
 */
@Entity('squad_call_ups')
export class SquadCallUpOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'call_up_id' })
  id!: string;

  @Column({ name: 'team_id' })
  teamId!: string;

  @Column({ length: 150, comment: 'e.g. "AFCON 2026 — Final squad"' })
  title!: string;

  @Column({ length: 150, nullable: true, name: 'competition' })
  competition?: string;

  @Column({ type: 'date', nullable: true, name: 'window_start' })
  windowStart?: Date;

  @Column({ type: 'date', nullable: true, name: 'window_end' })
  windowEnd?: Date;

  @Column({
    length: 20,
    default: 'DRAFT',
    comment: 'DRAFT | PUBLISHED',
  })
  status!: string;

  @Column({ type: 'timestamptz', nullable: true, name: 'published_at' })
  publishedAt?: Date;

  @OneToMany(() => SquadCallUpPlayerOrmEntity, (p) => p.callUp)
  players!: SquadCallUpPlayerOrmEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
