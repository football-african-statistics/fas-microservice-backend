import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';

// ORM Entities
import { Entities } from '@infrastructure/persistence/postgres/entities';

// Resolvers
import { Resolvers } from '@interfaces/graphql/resolvers';

// HTTP Controllers
import { PaymentCallbackController } from '@interfaces/http/payment-callback.controller';

// Payment Adapters
import { PayitCardAdapter } from '@infrastructure/adapters/payit-card.adapter';
import { PayitCryptoAdapter } from '@infrastructure/adapters/payit-crypto.adapter';
import { PAYMENT_GATEWAY_CARD, PAYMENT_GATEWAY_CRYPTO } from '@domain/ports/payment-gateway.interface';

// Command Handlers
import { CreateSubscriptionCategoryHandler } from '@application/commands/subscription-category/handler/create-subscription-category.handler';
import { CreateSubscriptionPlanHandler } from '@application/commands/subscription-plan/handler/create-subscription-plan.handler';
import { CreateUserSubscriptionHandler } from '@application/commands/user-subscription/handler/create-user-subscription.handler';
import { CheckoutSubscriptionHandler } from '@application/commands/checkout/handler/checkout-subscription.handler';

// Query Handlers
import { GetSubscriptionCategoriesHandler } from '@application/queries/subscription-category/handler/get-subscription-categories.handler';
import { GetSubscriptionPlansHandler } from '@application/queries/subscription-plan/handler/get-subscription-plans.handler';
import { GetUserSubscriptionsHandler } from '@application/queries/user-subscription/handler/get-user-subscriptions.handler';
import { GetPaymentStatusHandler } from '@application/queries/payment-status/handler/get-payment-status.handler';

import appConfig from '@infrastructure/config/app.config';
import payitConfig from '@infrastructure/config/payit.config';
import { typeOrmAsyncConfig } from '@infrastructure/config/typeorm.config';

const CommandHandlers = [
  CreateSubscriptionCategoryHandler,
  CreateSubscriptionPlanHandler,
  CreateUserSubscriptionHandler,
  CheckoutSubscriptionHandler,
];

const QueryHandlers = [
  GetSubscriptionCategoriesHandler,
  GetSubscriptionPlansHandler,
  GetUserSubscriptionsHandler,
  GetPaymentStatusHandler,
];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig, payitConfig] }),
    CqrsModule,

    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      playground: true,
    }),

    TypeOrmModule.forRootAsync(typeOrmAsyncConfig),
    TypeOrmModule.forFeature(Entities),

    HelpersModule,
    SharedModule.forRoot(),
  ],
  controllers: [PaymentCallbackController],
  providers: [
    { provide: PAYMENT_GATEWAY_CARD, useClass: PayitCardAdapter },
    { provide: PAYMENT_GATEWAY_CRYPTO, useClass: PayitCryptoAdapter },
    ...Resolvers,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
})
export class AppModule {}
