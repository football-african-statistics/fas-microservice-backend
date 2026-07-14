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
        // APQ está habilitado por defecto en Apollo Server 4
        // Deshabilitar introspección en producción
        introspection: process.env.NODE_ENV !== 'production',
      },
      gateway: {
        supergraphSdl: new ResilientIntrospectAndCompose(
          [
            {
              name: 'auth',
              url: process.env.AUTH_SERVICE_URL ?? 'http://localhost:3001/graphql',
              required: true,
            },
            {
              name: 'geography',
              url: process.env.GEOGRAPHY_SERVICE_URL ?? 'http://localhost:3000/graphql',
              required: true,
            },
            // {
            //   name: 'teams',
            //   url: process.env.TEAMS_SERVICE_URL ?? 'http://localhost:3002/graphql',
            //   required: true,
            // },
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
