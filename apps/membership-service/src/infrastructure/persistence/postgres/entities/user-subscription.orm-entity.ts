import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { SubscriptionPlanOrmEntity } from './subscription-plan.orm-entity';

@Entity('user_subscriptions')
export class UserSubscriptionOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'subscription_id' })
  id!: string;

  @Column({ name: 'user_id' })
  userId!: string;

  @ManyToOne(() => SubscriptionPlanOrmEntity)
  @JoinColumn({ name: 'plan_id' })
  plan!: SubscriptionPlanOrmEntity;

  @Column({ name: 'plan_id' })
  planId!: string;

  @Column({ length: 20, default: 'PENDING_APPROVAL' })
  status!: string;

  @Column({ type: 'timestamptz', name: 'start_date' })
  startDate!: Date;

  @Column({ type: 'timestamptz', name: 'end_date' })
  endDate!: Date;

  @Column({ default: true, name: 'auto_renew' })
  autoRenew!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
