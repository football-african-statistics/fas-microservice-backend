import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { RemoteGraphQLDataSource } from '@apollo/gateway';
import { ResilientIntrospectAndCompose } from './resilient-compose';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    GraphQLModule.forRoot<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      server: {
        introspection: process.env.NODE_ENV !== 'production',
      },
      gateway: {
        supergraphSdl: new ResilientIntrospectAndCompose(
          [
            {
              name: 'auth',
              url: process.env.AUTH_SERVICE_URL ?? 'http://localhost:3001/graphql',
              required: false,
            },
            {
              name: 'geography',
              url: process.env.GEOGRAPHY_SERVICE_URL ?? 'http://localhost:3000/graphql',
              required: false,
            },
            {
              name: 'teams',
              url: process.env.TEAMS_SERVICE_URL ?? 'http://localhost:3002/graphql',
              required: false,
            },
            {
              name: 'membership',
              url: process.env.MEMBERSHIP_SERVICE_URL ?? 'http://localhost:3003/graphql',
              required: false,
            },
          ],
          10000,
        ),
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
})
export class GatewayModule {}
