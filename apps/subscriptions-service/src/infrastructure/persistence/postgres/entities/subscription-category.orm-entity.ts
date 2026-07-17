import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { SubscriptionPlanOrmEntity } from './subscription-plan.orm-entity';

@Entity('subscription_categories')
export class SubscriptionCategoryOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'category_id' })
  id!: string;

  @Column({ length: 30, unique: true })
  code!: string;

  @Column({ length: 75, name: 'display_name' })
  displayName!: string;

  @Column({ default: 1, name: 'ui_sort_order' })
  uiSortOrder!: number;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @OneToMany(() => SubscriptionPlanOrmEntity, (plan) => plan.category)
  plans!: SubscriptionPlanOrmEntity[];

  @CreateDateColumn()
  createdAt!: Date;
}
