/**
 * Creates an auto-generated news article (always as DRAFT) from a domain event.
 * Unlike CreateNewsCommand (driven by the GraphQL input + validation), this is
 * fed by the event listener with pre-built, trusted fields.
 */
export interface AutoNewsData {
  title: string;
  body: string;
  summary?: string;
  category: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
}

export class CreateAutoNewsCommand {
  constructor(public readonly data: AutoNewsData) {}
}
