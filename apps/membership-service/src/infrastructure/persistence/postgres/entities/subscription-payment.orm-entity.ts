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

  @Column({
    length: 150,
    unique: true,
    name: 'invoice_number',
    comment: 'Identificador propio de la factura. Presente desde el estado PENDING.',
  })
  invoiceNumber!: string;

  @Column({
    length: 150,
    nullable: true,
    name: 'gateway_tx_id',
    comment: 'ID de transacción del gateway. Null hasta que el pago se confirma.',
  })
  gatewayTxId?: string;

  @Column({ length: 20, name: 'payment_status' })
  paymentStatus!: string;

  @Column({ type: 'timestamptz', name: 'payment_date', default: () => 'CURRENT_TIMESTAMP' })
  paymentDate!: Date;

  @Column({ length: 255, nullable: true, name: 'invoice_url' })
  invoiceUrl?: string;

  // Customer data (stored at payment time for user creation)
  @Column({ length: 75, name: 'customer_first_name', nullable: true })
  customerFirstName?: string;

  @Column({ length: 75, name: 'customer_last_name', nullable: true })
  customerLastName?: string;

  @Column({ length: 20, name: 'customer_phone', nullable: true })
  customerPhone?: string;

  @Column({ length: 50, name: 'customer_city', nullable: true })
  customerCity?: string;

  @Column({ length: 2, name: 'customer_country', nullable: true })
  customerCountry?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
