import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema0100000000000 implements MigrationInterface {
  name = 'InitSchema0100000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "continents" ("continent_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "code" character varying NOT NULL, "slug" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_ae0a871c183ed3175997afc0ff5" UNIQUE ("name"), CONSTRAINT "UQ_d5d076fd6c8e70f2e200483e87a" UNIQUE ("code"), CONSTRAINT "PK_5c8b685bfd55e65bcb6372b97eb" PRIMARY KEY ("continent_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "countries" ("country_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "flagUrl" character varying NOT NULL, "isoCode" character varying NOT NULL, "cafMember" boolean NOT NULL DEFAULT false, "continent_id" uuid, "slug" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_dfcc02f3af5189a35e56e3363db" UNIQUE ("isoCode"), CONSTRAINT "PK_9886b09af4b4724d595b2e3923c" PRIMARY KEY ("country_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "cities" ("city_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "country_id" uuid NOT NULL, "slug" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2cea114a4d9e4edb1a69d4eb079" PRIMARY KEY ("city_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "stadiums" ("stadium_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(150) NOT NULL, "city_id" uuid NOT NULL, "capacity" integer, "latitude" numeric(9,6), "longitude" numeric(9,6), "slug" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_45b5ae3afee8ac98f261af01194" PRIMARY KEY ("stadium_id")); COMMENT ON COLUMN "stadiums"."latitude" IS 'Latitud en grados decimales (WGS84), rango [-90, 90]'; COMMENT ON COLUMN "stadiums"."longitude" IS 'Longitud en grados decimales (WGS84), rango [-180, 180]'`,
    );
    await queryRunner.query(
      `CREATE TABLE "governance_federation" ("federation_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(120) NOT NULL, "code" character varying(15) NOT NULL, "confederation_id" uuid NOT NULL, "association_id" uuid NOT NULL, "country_id" uuid, "slug" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_5580702ad0bead54d26d231f809" UNIQUE ("code"), CONSTRAINT "PK_a5ae7443c2d95530072f8332815" PRIMARY KEY ("federation_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "featured_countries" ("featured_country_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "country_id" uuid NOT NULL, "featured_reason" character varying(255), "display_order" integer NOT NULL DEFAULT '0', "is_active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_bedc3bdc34f6766a677a743a5d3" PRIMARY KEY ("featured_country_id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_featured_country_country" ON "featured_countries" ("country_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "associations" ("association_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(120) NOT NULL, "code" character varying(10) NOT NULL, "confederation_id" uuid NOT NULL, "slug" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_1364d57e8f432246775b5f7c5a6" UNIQUE ("code"), CONSTRAINT "PK_976ea9b4e80caa24c9ed1dd290e" PRIMARY KEY ("association_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "governance_confederation" ("confederation_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "acronym" character varying(10) NOT NULL, "slug" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_6cea76158cb14e21d7a0a81817b" UNIQUE ("acronym"), CONSTRAINT "PK_ea27be843f290e31641e56995f7" PRIMARY KEY ("confederation_id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "countries" ADD CONSTRAINT "FK_c2bc9aaef9fff682f3566e0bce0" FOREIGN KEY ("continent_id") REFERENCES "continents"("continent_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cities" ADD CONSTRAINT "FK_4aa0d9a52c36ff93415934e2d2b" FOREIGN KEY ("country_id") REFERENCES "countries"("country_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "stadiums" ADD CONSTRAINT "FK_963efc0065b9a52a965166bd12e" FOREIGN KEY ("city_id") REFERENCES "cities"("city_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "governance_federation" ADD CONSTRAINT "FK_aebd3b597d09c713a77e00c29fe" FOREIGN KEY ("confederation_id") REFERENCES "governance_confederation"("confederation_id") ON DELETE RESTRICT ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "governance_federation" ADD CONSTRAINT "FK_679a97b907ca90a0e09bd2d37b6" FOREIGN KEY ("association_id") REFERENCES "associations"("association_id") ON DELETE RESTRICT ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "governance_federation" ADD CONSTRAINT "FK_d075f0c7f3e7f17cd028e459627" FOREIGN KEY ("country_id") REFERENCES "countries"("country_id") ON DELETE RESTRICT ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "featured_countries" ADD CONSTRAINT "FK_cb661c7338e8230941775bbc174" FOREIGN KEY ("country_id") REFERENCES "countries"("country_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "associations" ADD CONSTRAINT "FK_abfb2605e34921319f4ce84c4ae" FOREIGN KEY ("confederation_id") REFERENCES "governance_confederation"("confederation_id") ON DELETE RESTRICT ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "associations" DROP CONSTRAINT "FK_abfb2605e34921319f4ce84c4ae"`,
    );
    await queryRunner.query(
      `ALTER TABLE "featured_countries" DROP CONSTRAINT "FK_cb661c7338e8230941775bbc174"`,
    );
    await queryRunner.query(
      `ALTER TABLE "governance_federation" DROP CONSTRAINT "FK_d075f0c7f3e7f17cd028e459627"`,
    );
    await queryRunner.query(
      `ALTER TABLE "governance_federation" DROP CONSTRAINT "FK_679a97b907ca90a0e09bd2d37b6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "governance_federation" DROP CONSTRAINT "FK_aebd3b597d09c713a77e00c29fe"`,
    );
    await queryRunner.query(
      `ALTER TABLE "stadiums" DROP CONSTRAINT "FK_963efc0065b9a52a965166bd12e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cities" DROP CONSTRAINT "FK_4aa0d9a52c36ff93415934e2d2b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "countries" DROP CONSTRAINT "FK_c2bc9aaef9fff682f3566e0bce0"`,
    );
    await queryRunner.query(`DROP TABLE "governance_confederation"`);
    await queryRunner.query(`DROP TABLE "associations"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_featured_country_country"`);
    await queryRunner.query(`DROP TABLE "featured_countries"`);
    await queryRunner.query(`DROP TABLE "governance_federation"`);
    await queryRunner.query(`DROP TABLE "stadiums"`);
    await queryRunner.query(`DROP TABLE "cities"`);
    await queryRunner.query(`DROP TABLE "countries"`);
    await queryRunner.query(`DROP TABLE "continents"`);
  }
}
