import { Logger, Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PubsubModule } from './pubsub/pubsub.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { StandingsModule } from './standings/standings.module';
import { MediaModule } from './media/media.module';
import { NotificationsModule } from './notifications/notifications.module';
import { WsContext, WsTokenVerifier, WsUser, extractBearerToken } from './auth/ws-auth';
import { AuthoritativeAccessService } from '@fas/shared';

/** Subconjunto del Context de graphql-ws que usamos (extra es por conexión). */
interface WsConnectContext {
  connectionParams?: Readonly<Record<string, unknown>>;
  extra: unknown;
}

const logger = new Logger('WsAuth');

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      inject: [ConfigService],
      useFactory: async (config: ConfigService): Promise<ApolloDriverConfig> => {
        const access = new AuthoritativeAccessService(config);
        await access.onModuleInit();
        const verifier = new WsTokenVerifier(
          config.get<string>('AWS_REGION') || 'us-east-1',
          config.get<string>('COGNITO_USER_POOL_ID'),
          access,
        );

        return {
          playground: false,
          plugins: [ApolloServerPluginLandingPageLocalDefault()],
          autoSchemaFile: true,
          subscriptions: {
            'graphql-ws': {
              /**
               * Autenticación en el handshake. Con token válido la conexión queda
               * asociada al usuario. Sin token, o con token inválido/expirado, la
               * conexión sigue como anónima: los streams públicos funcionan y los
               * protegidos responden Forbidden. Los privilegios solo provienen de
               * un token verificado.
               */
              onConnect: async (ctx: WsConnectContext) => {
                const extra = ctx.extra as { user?: WsUser | null };
                extra.user = null;
                const token = extractBearerToken(ctx.connectionParams);
                if (!token || !verifier.enabled) return true;
                try {
                  extra.user = await verifier.verify(token);
                } catch (err) {
                  logger.warn(`Token WebSocket rechazado: ${(err as Error).message}`);
                }
                return true;
              },
            },
          },
          // Para subscriptions recibe { extra }; para HTTP (query health) no hay usuario.
          context: (arg: { extra?: { user?: WsUser | null } }): WsContext => ({
            user: arg?.extra?.user ?? null,
          }),
        };
      },
    }),
    PubsubModule,
    IngestionModule,
    StandingsModule,
    MediaModule,
    NotificationsModule,
  ],
})
export class WebsocketModule {}
