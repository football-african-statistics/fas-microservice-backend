import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import {
  StandingsNotifier,
  StandingsUpdatedPayload,
} from '@domain/ports/standings-notifier.interface';

function resolveProtoPath(): string {
  let dir = __dirname;
  for (let i = 0; i < 10; i++) {
    const candidate = join(dir, 'proto', 'ingestion.proto');
    if (existsSync(candidate)) return candidate;
    dir = dirname(dir);
  }
  throw new Error('apps/proto/ingestion.proto not found');
}

/**
 * Notifies the websocket-service (over gRPC) that a stage's standings changed,
 * so it can push a `standingsUpdated` GraphQL subscription to connected clients.
 * Fire-and-forget: failures are logged but never break the recalculation flow.
 */
@Injectable()
export class StandingsNotifierGrpcAdapter implements StandingsNotifier, OnModuleInit {
  private readonly logger = new Logger(StandingsNotifierGrpcAdapter.name);
  private client: any;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    const url = this.config.get('WEBSOCKET_GRPC_URL', 'localhost:50051');
    const protoPath = resolveProtoPath();

    const packageDefinition = protoLoader.loadSync(protoPath, {
      keepCase: true,
      longs: String,
      enums: String,
      defaults: true,
      oneofs: true,
    });
    const proto = (grpc.loadPackageDefinition(packageDefinition) as any).ingestion;
    this.client = new proto.StandingsNotification(url, grpc.credentials.createInsecure());

    this.logger.log(`gRPC StandingsNotification client connected to ${url}`);
  }

  async notifyStandingsUpdated(payload: StandingsUpdatedPayload): Promise<void> {
    if (!this.client) return;

    const request = {
      stageId: payload.stageId || '',
      competitionId: payload.competitionId || '',
      seasonId: payload.seasonId || '',
    };

    try {
      await new Promise<void>((resolve, reject) => {
        this.client.NotifyStandingsUpdated(request, (error: any) => {
          if (error) reject(error);
          else resolve();
        });
      });
      this.logger.debug(`Standings update published for stage ${payload.stageId}`);
    } catch (error: any) {
      this.logger.warn(
        `Could not publish standings update for stage ${payload.stageId}: ${error.message}`,
      );
    }
  }
}
