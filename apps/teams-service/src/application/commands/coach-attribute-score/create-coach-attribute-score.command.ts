export class CreateCoachAttributeScoreCommand {
  public readonly coachId: string;
  public readonly attributeId: string;
  public readonly scoreValue: number;
  public readonly evaluationDate?: string;

  constructor(data: {
    coachId: string;
    attributeId: string;
    scoreValue: number;
    evaluationDate?: string;
  }) {
    this.coachId = data.coachId;
    this.attributeId = data.attributeId;
    this.scoreValue = data.scoreValue;
    this.evaluationDate = data.evaluationDate;
  }
}
