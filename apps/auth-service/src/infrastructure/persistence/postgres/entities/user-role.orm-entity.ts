import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { UserOrmEntity } from './user.orm-entity';
import { RoleOrmEntity } from './role.orm-entity';

@Entity('user_roles')
@Unique('uq_user_role_composite', ['userId', 'roleId'])
export class UserRoleOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'user_role_id' })
  id!: string;

  @ManyToOne(() => UserOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserOrmEntity;

  @Column({ name: 'user_id' })
  userId!: string;

  @ManyToOne(() => RoleOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'role_id' })
  role!: RoleOrmEntity;

  @Column({ name: 'role_id' })
  roleId!: string;

  @CreateDateColumn({ name: 'assigned_at' })
  assignedAt!: Date;
}
