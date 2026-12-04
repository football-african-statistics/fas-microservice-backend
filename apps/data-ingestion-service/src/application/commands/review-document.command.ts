import { ReviewDocumentInput } from '@interfaces/graphql/inputs/review-document.input';

export class ReviewDocumentCommand {
  constructor(
    public readonly input: ReviewDocumentInput,
    public readonly reviewedBy: string,
  ) {}
}
