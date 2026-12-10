import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { RemoteGraphQLDataSource } from '@apollo/gateway';
import { ResilientIntrospectAndCompose } from './config/resilient-compose';
import { subgraphs } from './config/subgraphs.config';
import { PaymentWebhookController } from './controllers/payment-webhook.controller';
import { configuredMaxDepth, createDepthLimitRule } from './config/graphql-depth-limit';

const graphqlMaxDepth = configuredMaxDepth();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    GraphQLModule.forRoot<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      server: {
        introspection: process.env.NODE_ENV !== 'production',
        validationRules: [createDepthLimitRule(graphqlMaxDepth)],
      },
      gateway: {
        supergraphSdl: new ResilientIntrospectAndCompose(subgraphs, 10000),
        buildService({ url }) {
          return new RemoteGraphQLDataSource({
            url,
            willSendRequest({ request, context }: any) {
              request.http?.headers.set('authorization', context.req?.headers?.authorization ?? '');
            },
          });
        },
      },
    }),
  ],
  controllers: [PaymentWebhookController],
})
export class GatewayModule {}
