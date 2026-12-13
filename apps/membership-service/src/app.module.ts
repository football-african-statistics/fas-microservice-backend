import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { ScheduleModule } from '@nestjs/schedule';
import { AuditModule, SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';

// ORM Entities
import { SubscriptionCategoryOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-category.orm-entity';
import { SubscriptionPlanOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';
import { SubscriptionPaymentOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-payment.orm-entity';

// Resolvers
import { Resolvers } from '@interfaces/graphql/resolvers';

// HTTP Controllers
import { PaymentCallbackController } from '@interfaces/http/payment-callback.controller';

// Payment Adapters
import { PayitCardAdapter } from '@infrastructure/adapters/payit-card.adapter';
import { PayitCryptoAdapter } from '@infrastructure/adapters/payit-crypto.adapter';
import { AuthServiceAdapter } from '@infrastructure/adapters/auth-service.adapter';
import {
  PAYMENT_GATEWAY_CARD,
  PAYMENT_GATEWAY_CRYPTO,
} from '@domain/ports/payment-gateway.interface';
import { USER_MANAGEMENT } from '@domain/ports/user-management.interface';

import appConfig from '@infrastructure/config/app.config';
import payitConfig from '@infrastructure/config/payit.config';
import { typeOrmAsyncConfig } from '@infrastructure/config/typeorm.config';
import { CommandHandlers } from '@application/commands';
import { QueryHandlers } from '@application/queries';
import { SubscriptionExpiryJob } from '@application/jobs/subscription-expiry.job';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig, payitConfig] }),
    CqrsModule,
    ScheduleModule.forRoot(),

    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      playground: true,
    }),

    TypeOrmModule.forRootAsync(typeOrmAsyncConfig),
    TypeOrmModule.forFeature([
      SubscriptionCategoryOrmEntity,
      SubscriptionPlanOrmEntity,
      UserSubscriptionOrmEntity,
      SubscriptionPaymentOrmEntity,
    ]),

    HelpersModule,
    SharedModule.forRoot(),
    AuditModule.forRoot(),
  ],
  controllers: [PaymentCallbackController],
  providers: [
    { provide: PAYMENT_GATEWAY_CARD, useClass: PayitCardAdapter },
    { provide: PAYMENT_GATEWAY_CRYPTO, useClass: PayitCryptoAdapter },
    { provide: USER_MANAGEMENT, useClass: AuthServiceAdapter },
    SubscriptionExpiryJob,
    ...Resolvers,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
})
export class AppModule {}
