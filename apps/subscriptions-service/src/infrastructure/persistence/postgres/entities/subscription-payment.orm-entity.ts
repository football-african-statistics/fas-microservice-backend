import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { UserSubscriptionOrmEntity } from './user-subscription.orm-entity';

@Entity('subscription_payments')
export class SubscriptionPaymentOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'payment_id' })
  id!: string;

  @ManyToOne(() => UserSubscriptionOrmEntity)
  @JoinColumn({ name: 'subscription_id' })
  subscription!: UserSubscriptionOrmEntity;

  @Column({ name: 'subscription_id' })
  subscriptionId!: string;

  @Column({ type: 'numeric', precision: 8, scale: 2 })
  amount!: number;

  @Column({ length: 3, default: 'EUR' })
  currency!: string;

  @Column({ length: 50, name: 'payment_gateway' })
  paymentGateway!: string;

  @Column({ length: 150, unique: true, name: 'gateway_tx_id' })
  gatewayTxId!: string;

  @Column({ length: 20, name: 'payment_status' })
  paymentStatus!: string;

  @Column({ type: 'timestamptz', name: 'payment_date', default: () => 'CURRENT_TIMESTAMP' })
  paymentDate!: Date;

  @Column({ length: 255, nullable: true, name: 'invoice_url' })
  invoiceUrl?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
