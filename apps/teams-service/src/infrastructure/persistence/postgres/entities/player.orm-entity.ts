import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { TeamOrmEntity } from './team.orm-entity';
import { PlayerInternationalCapOrmEntity } from './player-international-cap.orm-entity';
import { PlayerAchievementOrmEntity } from './player-achievement.orm-entity';
import { PlayerAttributeScoreOrmEntity } from './player-attribute-score.orm-entity';

/**
 * Un dorsal no se repite dentro de un mismo equipo. Índice parcial: los
 * jugadores sin equipo o sin dorsal no participan. El nombre lo usa
 * application/commands/player/shirt-number.ts para traducir la violación.
 */
@Index('UQ_player_team_shirt_number', ['teamId', 'shirtNumber'], {
  unique: true,
  where: '"team_id" IS NOT NULL AND "shirt_number" IS NOT NULL',
})
@Entity('player')
export class PlayerOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'player_id' })
  id!: string;

  @ManyToOne('TeamOrmEntity', 'players', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'team_id' })
  team?: Relation<TeamOrmEntity>;

  @Column({ name: 'team_id', nullable: true })
  teamId?: string;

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

  /** ISO 3166-1 alpha-2 derivado del documento de ingesta que creo el jugador. */
  @Column({ length: 2, nullable: true, name: 'country_code' })
  countryCode?: string;

  /** Documento de ingesta que creo este jugador (idempotencia por documento). */
  @Column({ length: 36, nullable: true, name: 'source_document_id' })
  sourceDocumentId?: string;

  @Column({ type: 'enum', enum: ['GOALKEEPER', 'DEFENDER', 'MIDFIELDER', 'FORWARD'] })
  position!: string;

  @Column({ nullable: true, name: 'shirt_number' })
  shirtNumber?: number;

  @Column({ nullable: true, name: 'height_cm' })
  heightCm?: number;

  @Column({ nullable: true, name: 'weight_kg' })
  weightKg?: number;

  @Column({
    type: 'enum',
    enum: ['LEFT', 'RIGHT', 'AMBIDEXTROUS'],
    default: 'RIGHT',
    name: 'preferred_foot',
  })
  preferredFoot!: string;

  @Column({ length: 512, nullable: true, name: 'image_key' })
  imageKey?: string;

  @Column({ length: 150, nullable: true, name: 'email' })
  email?: string;

  @Column({ length: 20, nullable: true, name: 'phone' })
  phone?: string;

  @Column({
    type: 'int',
    nullable: true,
    name: 'market_value',
    comment: 'Estimated market value in EUR (up to ~2.1B)',
  })
  marketValue?: number;

  @Column({
    default: false,
    name: 'is_captain',
    comment: 'Whether the player is the national-team captain',
  })
  isCaptain!: boolean;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @Column({
    type: 'enum',
    enum: ['PUBLIC', 'RESTRICTED', 'CONFIDENTIAL'],
    default: 'PUBLIC',
    name: 'data_tier',
  })
  dataTier!: string;

  @OneToMany(() => PlayerInternationalCapOrmEntity, (cap) => cap.player)
  internationalCaps!: PlayerInternationalCapOrmEntity[];

  @OneToMany(() => PlayerAchievementOrmEntity, (ach) => ach.player)
  achievements!: PlayerAchievementOrmEntity[];

  @OneToMany(() => PlayerAttributeScoreOrmEntity, (attr) => attr.player)
  attributeScores!: PlayerAttributeScoreOrmEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
