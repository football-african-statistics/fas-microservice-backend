import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema0100000000000 implements MigrationInterface {
  name = 'InitSchema0100000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "seasons" ("season_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(20) NOT NULL, "name" character varying(50) NOT NULL, "start_date" date NOT NULL, "end_date" date NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_0ea6d0d00aa6a3c91a92aecc85c" UNIQUE ("code"), CONSTRAINT "PK_7ec5a70c589ce37a1c55159e466" PRIMARY KEY ("season_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "competitions" ("competition_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "season_id" uuid NOT NULL, "name" character varying(100) NOT NULL, "code" character varying(30) NOT NULL, "competition_type" character varying(20) NOT NULL, "division_level" integer NOT NULL DEFAULT '1', "country_code" character varying(3), "federation_id" character varying, "gender" character varying(20) NOT NULL DEFAULT 'MASCULINE', "is_active" boolean NOT NULL DEFAULT true, "logo_url" character varying(255), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_ef597241206d12ef3869dac7137" UNIQUE ("code"), CONSTRAINT "PK_2b72f9166a8f8f8fb5e6a3dc7ed" PRIMARY KEY ("competition_id")); COMMENT ON COLUMN "competitions"."competition_type" IS 'LEAGUE | CUP | HYBRID'; COMMENT ON COLUMN "competitions"."division_level" IS 'Tier: 1 = top division, 2 = second, ...'; COMMENT ON COLUMN "competitions"."country_code" IS 'ISO 3166-1 alpha-2 (e.g. NG), same as geography countries.isoCode; null for international'`,
    );
    await queryRunner.query(
      `CREATE TABLE "stages" ("stage_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "competition_id" uuid NOT NULL, "name" character varying(100) NOT NULL, "stage_type" character varying(20) NOT NULL, "sort_order" integer NOT NULL DEFAULT '1', "promotion_spots" integer NOT NULL DEFAULT '0', "relegation_spots" integer NOT NULL DEFAULT '0', "is_active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_4cd030b35a4074cafafdb57b931" PRIMARY KEY ("stage_id")); COMMENT ON COLUMN "stages"."stage_type" IS 'ROUND_ROBIN | KNOCKOUT | GROUP'; COMMENT ON COLUMN "stages"."promotion_spots" IS 'Top N positions that get promoted'; COMMENT ON COLUMN "stages"."relegation_spots" IS 'Bottom N positions that get relegated'`,
    );
    await queryRunner.query(
      `CREATE TABLE "fixtures" ("fixture_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "stage_id" uuid NOT NULL, "matchday_number" integer NOT NULL, "label" character varying(50), "scheduled_date" date, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1f12e49eaf601741c9e9346d2ea" PRIMARY KEY ("fixture_id")); COMMENT ON COLUMN "fixtures"."label" IS 'e.g. Jornada 1, Matchday 22'`,
    );
    await queryRunner.query(
      `CREATE TABLE "matches" ("match_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source_document_id" character varying(36), "fixture_id" uuid NOT NULL, "home_team_id" character varying NOT NULL, "away_team_id" character varying NOT NULL, "stadium_id" character varying, "referee_id" character varying, "kick_off" TIMESTAMP WITH TIME ZONE, "home_score" integer, "away_score" integer, "home_score_et" integer, "away_score_et" integer, "home_penalties" integer, "away_penalties" integer, "status" character varying(20) NOT NULL DEFAULT 'SCHEDULED', "attendance" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_fc1e0ceed974649e53f113ca67e" PRIMARY KEY ("match_id")); COMMENT ON COLUMN "matches"."home_score_et" IS 'Home goals in extra time'; COMMENT ON COLUMN "matches"."away_score_et" IS 'Away goals in extra time'; COMMENT ON COLUMN "matches"."home_penalties" IS 'Home penalty shootout goals'; COMMENT ON COLUMN "matches"."away_penalties" IS 'Away penalty shootout goals'; COMMENT ON COLUMN "matches"."status" IS 'SCHEDULED | LIVE | FINISHED | POSTPONED | CANCELLED'`,
    );
    await queryRunner.query(
      `CREATE TABLE "team_match_statistics" ("team_match_statistic_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "match_id" uuid NOT NULL, "team_id" character varying NOT NULL, "possession" integer, "total_shots" integer, "shots_on_target" integer, "corners" integer, "fouls" integer, "offsides" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "uq_team_match_stat" UNIQUE ("match_id", "team_id"), CONSTRAINT "PK_7728cbea4ec774646a5c3dc64b3" PRIMARY KEY ("team_match_statistic_id")); COMMENT ON COLUMN "team_match_statistics"."possession" IS 'Ball possession percentage (0-100)'`,
    );
    await queryRunner.query(
      `CREATE TABLE "standings" ("standing_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "stage_id" uuid NOT NULL, "team_id" character varying NOT NULL, "played" integer NOT NULL DEFAULT '0', "won" integer NOT NULL DEFAULT '0', "drawn" integer NOT NULL DEFAULT '0', "lost" integer NOT NULL DEFAULT '0', "goals_for" integer NOT NULL DEFAULT '0', "goals_against" integer NOT NULL DEFAULT '0', "goal_difference" integer NOT NULL DEFAULT '0', "points" integer NOT NULL DEFAULT '0', "position" integer, "group" character varying(50), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "uq_standing_team_stage" UNIQUE ("stage_id", "team_id"), CONSTRAINT "PK_ba8211549e8313247ae0a3f6c13" PRIMARY KEY ("standing_id")); COMMENT ON COLUMN "standings"."group" IS 'e.g. Group A, Group B'`,
    );
    await queryRunner.query(
      `CREATE TABLE "player_match_statistic" ("player_stat_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "match_id" uuid NOT NULL, "player_id" character varying NOT NULL, "team_id" character varying NOT NULL, "minutes_played" integer NOT NULL DEFAULT '0', "goals" integer NOT NULL DEFAULT '0', "assists" integer NOT NULL DEFAULT '0', "shots_on_target" integer NOT NULL DEFAULT '0', "shots_off_target" integer NOT NULL DEFAULT '0', "passes_completed" integer NOT NULL DEFAULT '0', "passes_total" integer NOT NULL DEFAULT '0', "fouls_committed" integer NOT NULL DEFAULT '0', "fouls_drawn" integer NOT NULL DEFAULT '0', "yellow_cards" integer NOT NULL DEFAULT '0', "red_cards" integer NOT NULL DEFAULT '0', "distance_covered_km" numeric(4,2) NOT NULL DEFAULT '0', "data_tier" character varying(20) NOT NULL DEFAULT 'PUBLIC', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "uq_player_match" UNIQUE ("match_id", "player_id"), CONSTRAINT "PK_bc95881e393c707d25a6c95721f" PRIMARY KEY ("player_stat_id")); COMMENT ON COLUMN "player_match_statistic"."data_tier" IS 'Security classification'`,
    );
    await queryRunner.query(
      `CREATE TABLE "match_referee_assignments" ("assignment_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "match_id" uuid NOT NULL, "referee_id" character varying, "referee_name" character varying(150), "role" character varying(20) NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'RESTRICTED', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "uq_match_referee_role" UNIQUE ("match_id", "role"), CONSTRAINT "PK_3c6e37ddc12dd53670730311a36" PRIMARY KEY ("assignment_id")); COMMENT ON COLUMN "match_referee_assignments"."referee_name" IS 'Raw referee name when referee_id is unresolved'; COMMENT ON COLUMN "match_referee_assignments"."role" IS 'MAIN | ASSISTANT_1 | ASSISTANT_2 | FOURTH_OFFICIAL | VAR | AVAR | COMMISSIONER | REFEREE_ASSESSOR'; COMMENT ON COLUMN "match_referee_assignments"."status" IS 'RESTRICTED (under reserve) | PUBLISHED (disclosed)'`,
    );
    await queryRunner.query(
      `CREATE TABLE "match_lineups" ("lineup_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "match_id" uuid NOT NULL, "team_id" character varying NOT NULL, "player_id" character varying, "player_name" character varying(150), "role" character varying(20) NOT NULL DEFAULT 'STARTER', "shirt_number" integer, "is_captain" boolean NOT NULL DEFAULT false, "is_goalkeeper" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_daaedb8b8de6200ea94467c8ba8" PRIMARY KEY ("lineup_id")); COMMENT ON COLUMN "match_lineups"."player_name" IS 'Raw name from the sheet when player_id is unresolved'; COMMENT ON COLUMN "match_lineups"."role" IS 'STARTER | SUBSTITUTE'`,
    );
    await queryRunner.query(
      `CREATE TABLE "match_events" ("event_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "match_id" uuid NOT NULL, "event_type" character varying(30) NOT NULL, "minute" integer NOT NULL, "added_time" integer, "player_id" character varying, "secondary_player_id" character varying, "team_id" character varying NOT NULL, "notes" text, "source_document_id" character varying(36), "source_event_key" character varying(80), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_8f8c2d8894caeb17ab7a9ffc30f" PRIMARY KEY ("event_id")); COMMENT ON COLUMN "match_events"."event_type" IS 'GOAL | YELLOW_CARD | RED_CARD | SUBSTITUTION | PENALTY | OWN_GOAL'; COMMENT ON COLUMN "match_events"."secondary_player_id" IS 'Assist or substituted player'`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_match_events_source_document" ON "match_events" ("source_document_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "bracket_ties" ("tie_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "stage_id" uuid NOT NULL, "round" integer NOT NULL, "round_name" character varying(40) NOT NULL, "order_in_round" integer NOT NULL, "legs" integer NOT NULL DEFAULT '1', "home_team_id" character varying, "away_team_id" character varying, "winner_team_id" character varying, "next_tie_id" character varying, "next_slot" character varying(4), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b0d46d969a327ea20c7fa4e8eae" PRIMARY KEY ("tie_id")); COMMENT ON COLUMN "bracket_ties"."round" IS '1 = first round, increasing toward the final'; COMMENT ON COLUMN "bracket_ties"."round_name" IS 'e.g. Round of 16, Quarter-final, Final'; COMMENT ON COLUMN "bracket_ties"."order_in_round" IS 'Position of this tie within its round (0-based)'; COMMENT ON COLUMN "bracket_ties"."legs" IS 'Number of legs: 1 (single) or 2 (home-and-away)'; COMMENT ON COLUMN "bracket_ties"."next_tie_id" IS 'Tie the winner advances to'; COMMENT ON COLUMN "bracket_ties"."next_slot" IS 'HOME | AWAY slot in the next tie'`,
    );
    await queryRunner.query(
      `ALTER TABLE "competitions" ADD CONSTRAINT "FK_005fff4d292eddcd9d7aa2821c6" FOREIGN KEY ("season_id") REFERENCES "seasons"("season_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "stages" ADD CONSTRAINT "FK_79c81b1ca8dbfe902431ebb7132" FOREIGN KEY ("competition_id") REFERENCES "competitions"("competition_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "fixtures" ADD CONSTRAINT "FK_a172b62c9d6fc6158426e6751ab" FOREIGN KEY ("stage_id") REFERENCES "stages"("stage_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "matches" ADD CONSTRAINT "FK_b0b67c44555f5a17b4c6610c0e8" FOREIGN KEY ("fixture_id") REFERENCES "fixtures"("fixture_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_match_statistics" ADD CONSTRAINT "FK_5c4a1cd0f131ef37f5133169f22" FOREIGN KEY ("match_id") REFERENCES "matches"("match_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "standings" ADD CONSTRAINT "FK_bc99d25bac42f805aef212479cc" FOREIGN KEY ("stage_id") REFERENCES "stages"("stage_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_match_statistic" ADD CONSTRAINT "FK_46b8d493139a1d1d48177addaa0" FOREIGN KEY ("match_id") REFERENCES "matches"("match_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "match_referee_assignments" ADD CONSTRAINT "FK_8f4acc1e4e23e3e8458fbdcdca6" FOREIGN KEY ("match_id") REFERENCES "matches"("match_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "match_lineups" ADD CONSTRAINT "FK_90df5204130ca28c11c4b089fde" FOREIGN KEY ("match_id") REFERENCES "matches"("match_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "match_events" ADD CONSTRAINT "FK_5bd1e02201ebf85de3ba5b70a83" FOREIGN KEY ("match_id") REFERENCES "matches"("match_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bracket_ties" ADD CONSTRAINT "FK_102521c0eeae28bced774062184" FOREIGN KEY ("stage_id") REFERENCES "stages"("stage_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bracket_ties" DROP CONSTRAINT "FK_102521c0eeae28bced774062184"`,
    );
    await queryRunner.query(
      `ALTER TABLE "match_events" DROP CONSTRAINT "FK_5bd1e02201ebf85de3ba5b70a83"`,
    );
    await queryRunner.query(
      `ALTER TABLE "match_lineups" DROP CONSTRAINT "FK_90df5204130ca28c11c4b089fde"`,
    );
    await queryRunner.query(
      `ALTER TABLE "match_referee_assignments" DROP CONSTRAINT "FK_8f4acc1e4e23e3e8458fbdcdca6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "player_match_statistic" DROP CONSTRAINT "FK_46b8d493139a1d1d48177addaa0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standings" DROP CONSTRAINT "FK_bc99d25bac42f805aef212479cc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_match_statistics" DROP CONSTRAINT "FK_5c4a1cd0f131ef37f5133169f22"`,
    );
    await queryRunner.query(
      `ALTER TABLE "matches" DROP CONSTRAINT "FK_b0b67c44555f5a17b4c6610c0e8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "fixtures" DROP CONSTRAINT "FK_a172b62c9d6fc6158426e6751ab"`,
    );
    await queryRunner.query(
      `ALTER TABLE "stages" DROP CONSTRAINT "FK_79c81b1ca8dbfe902431ebb7132"`,
    );
    await queryRunner.query(
      `ALTER TABLE "competitions" DROP CONSTRAINT "FK_005fff4d292eddcd9d7aa2821c6"`,
    );
    await queryRunner.query(`DROP TABLE "bracket_ties"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_match_events_source_document"`);
    await queryRunner.query(`DROP TABLE "match_events"`);
    await queryRunner.query(`DROP TABLE "match_lineups"`);
    await queryRunner.query(`DROP TABLE "match_referee_assignments"`);
    await queryRunner.query(`DROP TABLE "player_match_statistic"`);
    await queryRunner.query(`DROP TABLE "standings"`);
    await queryRunner.query(`DROP TABLE "team_match_statistics"`);
    await queryRunner.query(`DROP TABLE "matches"`);
    await queryRunner.query(`DROP TABLE "fixtures"`);
    await queryRunner.query(`DROP TABLE "stages"`);
    await queryRunner.query(`DROP TABLE "competitions"`);
    await queryRunner.query(`DROP TABLE "seasons"`);
  }
}
