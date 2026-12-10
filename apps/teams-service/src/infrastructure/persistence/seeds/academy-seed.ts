import 'reflect-metadata';
import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';

dotenvConfig({ path: join(__dirname, '../../../../.env') });

import { Raw, type DataSource } from 'typeorm';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { connectionSource } = require('../../config/typeorm.config') as {
  connectionSource: DataSource;
};

import { AcademyOrmEntity } from '../postgres/entities/academy.orm-entity';
import { TeamOrmEntity } from '../postgres/entities/team.orm-entity';
import academies = require('./data/academies.data.json');

interface AcademySeedRecord {
  id: string;
  name: string;
  iso: string;
  city?: string | null;
  founded?: string | null;
  founder?: string | null;
  website?: string | null;
  gender?: string | null;
  ageGroups?: number[];
  description?: string | null;
  club?: { clubName?: string } | null;
}

function normalize(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Seeds the curated academy catalogue (the same real records the public
 * directory used to load from Wikipedia). It does not generate mock academies,
 * does not delete rows, and only links a senior team when the name matches
 * exactly inside the same country. Federation ids are cross-service references
 * and are resolved later during review, so they are left untouched here.
 */
async function seedAcademies() {
  await connectionSource.initialize();
  const academyRepo = connectionSource.getRepository(AcademyOrmEntity);
  const teamRepo = connectionSource.getRepository(TeamOrmEntity);
  const teams = await teamRepo.find();
  const records = academies as AcademySeedRecord[];
  let created = 0;
  let updated = 0;

  for (const record of records) {
    const name = record.name?.trim();
    const countryCode = record.iso?.toUpperCase();
    if (!name || !/^[A-Z]{2}$/.test(countryCode)) continue;

    const seniorName = record.club?.clubName;
    const seniorTeam = seniorName
      ? teams.find(
          (team) =>
            normalize(team.name) === normalize(seniorName) &&
            (!team.countryCode || team.countryCode === countryCode),
        )
      : undefined;
    const existing = await academyRepo.findOne({
      where: {
        name: Raw((alias) => `LOWER(${alias}) = :name`, { name: name.toLowerCase() }),
        countryCode,
      },
    });
    const payload = {
      name,
      countryCode,
      city: record.city ?? undefined,
      founded: record.founded ? Number(record.founded) : undefined,
      founder: record.founder ?? undefined,
      website: record.website ?? undefined,
      gender:
        record.gender === 'M'
          ? 'MALE'
          : record.gender === 'F'
            ? 'FEMALE'
            : record.gender === 'mixed'
              ? 'MIXED'
              : 'UNKNOWN',
      ageGroups: record.ageGroups ?? [],
      description: record.description ?? undefined,
      seniorTeamId: seniorTeam?.id,
    };

    if (existing) {
      await academyRepo.save(academyRepo.create({ ...existing, ...payload }));
      updated++;
    } else {
      await academyRepo.save(academyRepo.create(payload));
      created++;
    }
  }

  console.log(`Academies seed completed: ${created} created, ${updated} updated`);
  await connectionSource.destroy();
}

seedAcademies().catch((err) => {
  console.error('Academies seed failed:', err);
  process.exit(1);
});
