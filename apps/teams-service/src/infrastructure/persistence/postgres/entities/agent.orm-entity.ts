import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export const AGENT_LICENSE_STATUSES = ['LICENSED', 'SUSPENDED', 'EXPIRED', 'PENDING'] as const;
export type AgentLicenseStatus = (typeof AGENT_LICENSE_STATUSES)[number];

/**
 * Licensed FIFA football agent registered in an African country.
 * Contact fields are never returned by the public listing/detail queries;
 * they are exposed only through the permission-guarded `agentContacts` query.
 */
@Entity('agents')
export class AgentOrmEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'agent_id' })
  id!: string;

  @Column({ length: 150 })
  name!: string;

  @Column({ length: 50, name: 'license_number' })
  licenseNumber!: string;

  @Column({ length: 20, name: 'license_status', default: 'LICENSED' })
  licenseStatus!: string;

  @Column({ length: 150, nullable: true })
  company?: string;

  /** Nationality of the agent (ISO 3166-1 alpha-2). */
  @Column({ length: 2 })
  nationality!: string;

  /** Country where the agent is registered / exercises (ISO 3166-1 alpha-2). */
  @Column({ length: 2, name: 'country_code' })
  countryCode!: string;

  @Column({ length: 150, nullable: true, name: 'contact_email' })
  contactEmail?: string;

  @Column({ length: 30, nullable: true, name: 'contact_phone' })
  contactPhone?: string;

  @Column({ length: 36, nullable: true, name: 'source_document_id' })
  sourceDocumentId?: string;

  @Column({ nullable: true, name: 'user_id' })
  userId?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
