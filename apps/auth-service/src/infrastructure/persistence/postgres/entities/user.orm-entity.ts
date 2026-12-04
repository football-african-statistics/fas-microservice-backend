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

  @Column({ unique: true })
  cognitoSub!: string;

  @Column({ unique: true })
  email!: string;

  @Column({ length: 75, name: 'first_name', nullable: true })
  firstName?: string;

  @Column({ length: 75, name: 'last_name', nullable: true })
  lastName?: string;

  @Column({ length: 20, nullable: true })
  phone?: string;

  @Column({ length: 50, nullable: true })
  city?: string;

  @Column({ length: 2, nullable: true })
  country?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
