import { ObjectType, Field, ID } from '@nestjs/graphql';

/**
 * Resultado de encolar un recálculo de estadísticas (FP-55). El recálculo es
 * asíncrono (BullMQ); esta respuesta confirma que el job quedó en cola. El
 * operador recibe la notificación de finalización por el canal realtime de
 * standings (websocket-service).
 */
@ObjectType({ description: 'Acknowledgement that a stats recalculation was enqueued' })
export class StatsRecalcEnqueuedType {
  @Field(() => ID, { description: 'BullMQ job id' })
  jobId!: string;

  @Field({ description: 'Queue status (always QUEUED on success)' })
  status!: string;

  @Field({ description: 'Competition whose stats will be recalculated' })
  competitionId!: string;
}
