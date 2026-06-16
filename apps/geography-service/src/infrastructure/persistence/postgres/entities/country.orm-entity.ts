import { Entity, Column } from 'typeorm';
import { BaseOrmEntity } from './base-orm.entity';

@Entity('countries')
export class CountryOrmEntity extends BaseOrmEntity {
  @Column()
  name!: string;

  @Column({ unique: true })
  isoCode!: string;

  @Column({ nullable: true })
  flagEmoji?: string;

  @Column({ default: false })
  cafMember!: boolean;
}
