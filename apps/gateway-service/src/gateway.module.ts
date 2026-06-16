import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloGatewayDriver, ApolloGatewayDriverConfig } from '@nestjs/apollo';
import { ResilientIntrospectAndCompose, SubgraphConfig } from './resilient-compose';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    GraphQLModule.forRootAsync<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const subgraphs: SubgraphConfig[] = [
          {
            name: 'auth',
            url: config.get('AUTH_SERVICE_URL', 'http://localhost:3001/graphql'),
            required: true,
          },
          {
            name: 'geography',
            url: config.get('GEOGRAPHY_SERVICE_URL', 'http://localhost:3000/graphql'),
            required: true,
          },
        ];

        return {
          gateway: {
            supergraphSdl: new ResilientIntrospectAndCompose(
              subgraphs,
              config.get<number>('POLL_INTERVAL_MS', 10000),
            ),
          },
        };
      },
    }),
  ],
})
export class GatewayModule {}
