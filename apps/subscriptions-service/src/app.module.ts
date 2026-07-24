import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { SharedModule } from '@fas/shared';
import { HelpersModule } from '@fas/helpers';

// ORM Entities
import { SubscriptionCategoryOrmEntity } from './infrastructure/persistence/postgres/entities/subscription-category.orm-entity';
import { SubscriptionPlanOrmEntity } from './infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';
import { UserSubscriptionOrmEntity } from './infrastructure/persistence/postgres/entities/user-subscription.orm-entity';
import { SubscriptionPaymentOrmEntity } from './infrastructure/persistence/postgres/entities/subscription-payment.orm-entity';

// Resolvers
import { Resolvers } from './interfaces/graphql/resolvers';

// Command Handlers
import { CreateSubscriptionCategoryHandler } from './application/commands/subscription-category/handler/create-subscription-category.handler';
import { CreateSubscriptionPlanHandler } from './application/commands/subscription-plan/handler/create-subscription-plan.handler';
import { CreateUserSubscriptionHandler } from './application/commands/user-subscription/handler/create-user-subscription.handler';

// Query Handlers
import { GetSubscriptionCategoriesHandler } from './application/queries/subscription-category/handler/get-subscription-categories.handler';
import { GetSubscriptionPlansHandler } from './application/queries/subscription-plan/handler/get-subscription-plans.handler';
import { GetUserSubscriptionsHandler } from './application/queries/user-subscription/handler/get-user-subscriptions.handler';

import appConfig from './infrastructure/config/app.config';
import { typeOrmAsyncConfig } from './infrastructure/config/typeorm.config';

const CommandHandlers = [
  CreateSubscriptionCategoryHandler,
  CreateSubscriptionPlanHandler,
  CreateUserSubscriptionHandler,
];

const QueryHandlers = [
  GetSubscriptionCategoriesHandler,
  GetSubscriptionPlansHandler,
  GetUserSubscriptionsHandler,
];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig] }),
    CqrsModule,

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
  ],
  providers: [
    ...Resolvers,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
})
export class AppModule {}
