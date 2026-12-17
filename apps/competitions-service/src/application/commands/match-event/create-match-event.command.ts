import { CreateMatchEventInput } from '@interfaces/graphql/inputs/create-match-event.input';

/** Internal extension for ingestion-created events (not exposed in GraphQL). */
export type CreateMatchEventPayload = CreateMatchEventInput & {
  sourceDocumentId?: string;
  /** Deterministic position within the source document (e.g. goal:0). */
  sourceEventKey?: string;
};

export class CreateMatchEventCommand {
  constructor(public readonly input: CreateMatchEventPayload) {}
}
