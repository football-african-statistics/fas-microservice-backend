export class CreateRefereeCommand {
  public readonly federationId: string;
  public readonly firstName: string;
  public readonly lastName: string;
  public readonly dateOfBirth: string;
  public readonly badgeType: string;
  public readonly nationality: string;
  public readonly city: string;
  public readonly isFifaBadge?: boolean;
  public readonly refereeDivision?: number;

  constructor(data: {
    federationId: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    badgeType: string;
    nationality: string;
    city: string;
    isFifaBadge?: boolean;
    refereeDivision?: number;
  }) {
    this.federationId = data.federationId;
    this.firstName = data.firstName;
    this.lastName = data.lastName;
    this.dateOfBirth = data.dateOfBirth;
    this.badgeType = data.badgeType;
    this.nationality = data.nationality;
    this.city = data.city;
    this.isFifaBadge = data.isFifaBadge;
    this.refereeDivision = data.refereeDivision;
  }
}
