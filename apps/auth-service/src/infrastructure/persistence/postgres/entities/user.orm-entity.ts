import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('users')
export class UserOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true, length: 128, name: 'cognito_sub' })
  cognitoSub!: string;

  @Column({ unique: true, length: 150 })
  email!: string;

  @Column({ length: 75, name: 'first_name', nullable: true })
  firstName?: string;

  @Column({ length: 75, name: 'last_name', nullable: true })
  lastName?: string;

  @Column({ length: 20, name: 'phone_number', nullable: true })
  phone?: string;

  @Column({ length: 50, nullable: true })
  city?: string;

  @Column({ length: 2, nullable: true })
  country?: string;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
