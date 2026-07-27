import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  UpdateDateColumn,
} from 'typeorm';
import { SubscriptionCategoryOrmEntity } from './subscription-category.orm-entity';

@Entity('subscription_plans')
export class SubscriptionPlanOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'plan_id' })
  id!: string;

  @ManyToOne(() => SubscriptionCategoryOrmEntity, (category) => category.plans)
  @JoinColumn({ name: 'category_id' })
  category!: SubscriptionCategoryOrmEntity;

  @Column({ name: 'category_id' })
  categoryId!: string;

  @Column({ length: 30, unique: true })
  code!: string;

  @Column({ length: 50 })
  name!: string;

  @Column({ type: 'numeric', precision: 6, scale: 2, name: 'price_annual' })
  priceAnnual!: number;

  @Column({ type: 'numeric', precision: 6, scale: 2, name: 'price_monthly' })
  priceMonthly: number;

  @Column({ default: false, name: 'requires_verification' })
  requiresVerification!: boolean;

  @Column({ default: false, name: 'has_contact_access' })
  hasContactAccess!: boolean;

  @Column({ default: false, name: 'has_transfer_access' })
  hasTransferAccess!: boolean;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @Column({ length: 30, name: 'role_code' })
  roleCode!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

}
