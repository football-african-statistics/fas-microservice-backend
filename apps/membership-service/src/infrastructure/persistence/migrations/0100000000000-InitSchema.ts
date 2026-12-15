import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema0100000000000 implements MigrationInterface {
  name = 'InitSchema0100000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "subscription_categories" ("category_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying(30) NOT NULL, "display_name" character varying(75) NOT NULL, "ui_sort_order" integer NOT NULL DEFAULT '1', "is_active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_77c57acffff68ee810b954d7f62" UNIQUE ("code"), CONSTRAINT "PK_4acb839a59be3ca7a08182365f7" PRIMARY KEY ("category_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "subscription_plans" ("plan_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "category_id" uuid NOT NULL, "code" character varying(30) NOT NULL, "name" character varying(50) NOT NULL, "price_annual" numeric(6,2) NOT NULL, "price_monthly" numeric(6,2) NOT NULL, "requires_verification" boolean NOT NULL DEFAULT false, "has_contact_access" boolean NOT NULL DEFAULT false, "has_transfer_access" boolean NOT NULL DEFAULT false, "is_active" boolean NOT NULL DEFAULT true, "role_code" character varying(30) NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_2d2df70a81d37c893ef216caf8a" UNIQUE ("code"), CONSTRAINT "PK_b4981d1de3241e0eb9c2e927b87" PRIMARY KEY ("plan_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_subscriptions" ("subscription_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" character varying NOT NULL, "plan_id" uuid NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'PENDING_APPROVAL', "start_date" TIMESTAMP WITH TIME ZONE NOT NULL, "end_date" TIMESTAMP WITH TIME ZONE NOT NULL, "auto_renew" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f86b815c53c558058190e4b3026" PRIMARY KEY ("subscription_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "subscription_payments" ("payment_id" uuid NOT NULL DEFAULT uuid_generate_v4(), "subscription_id" uuid NOT NULL, "amount" numeric(8,2) NOT NULL, "currency" character varying(3) NOT NULL DEFAULT 'EUR', "payment_gateway" character varying(50) NOT NULL, "invoice_number" character varying(150) NOT NULL, "gateway_tx_id" character varying(150), "payment_status" character varying(20) NOT NULL, "payment_date" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "invoice_url" character varying(255), "customer_first_name" character varying(75), "customer_last_name" character varying(75), "customer_phone" character varying(20), "customer_city" character varying(50), "customer_country" character varying(2), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_3e51a39cdc9a809c529b1535f74" UNIQUE ("invoice_number"), CONSTRAINT "PK_173289b1de8485fbb852ff08fa8" PRIMARY KEY ("payment_id")); COMMENT ON COLUMN "subscription_payments"."invoice_number" IS 'Identificador propio de la factura. Presente desde el estado PENDING.'; COMMENT ON COLUMN "subscription_payments"."gateway_tx_id" IS 'ID de transacción del gateway. Null hasta que el pago se confirma.'`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_plans" ADD CONSTRAINT "FK_f3883dd3a52079b701285f18fe0" FOREIGN KEY ("category_id") REFERENCES "subscription_categories"("category_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_subscriptions" ADD CONSTRAINT "FK_fe0520c7b2c1c5792446086491f" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("plan_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_payments" ADD CONSTRAINT "FK_3d76b7ca2d964925a54ad9fd516" FOREIGN KEY ("subscription_id") REFERENCES "user_subscriptions"("subscription_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "subscription_payments" DROP CONSTRAINT "FK_3d76b7ca2d964925a54ad9fd516"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_subscriptions" DROP CONSTRAINT "FK_fe0520c7b2c1c5792446086491f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_plans" DROP CONSTRAINT "FK_f3883dd3a52079b701285f18fe0"`,
    );
    await queryRunner.query(`DROP TABLE "subscription_payments"`);
    await queryRunner.query(`DROP TABLE "user_subscriptions"`);
    await queryRunner.query(`DROP TABLE "subscription_plans"`);
    await queryRunner.query(`DROP TABLE "subscription_categories"`);
  }
}
