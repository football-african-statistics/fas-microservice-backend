export class CreatePlayerCommand {
  public readonly firstName: string;
  public readonly lastName: string;
  public readonly dateOfBirth: string;
  public readonly nationality: string;
  public readonly position: string;
  public readonly teamId?: string;
  public readonly shirtNumber?: number;
  public readonly heightCm?: number;
  public readonly weightKg?: number;
  public readonly preferredFoot?: string;
  public readonly dataTier?: string;

  constructor(data: {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    nationality: string;
    position: string;
    teamId?: string;
    shirtNumber?: number;
    heightCm?: number;
    weightKg?: number;
    preferredFoot?: string;
    dataTier?: string;
  }) {
    this.firstName = data.firstName;
    this.lastName = data.lastName;
    this.dateOfBirth = data.dateOfBirth;
    this.nationality = data.nationality;
    this.position = data.position;
    this.teamId = data.teamId;
    this.shirtNumber = data.shirtNumber;
    this.heightCm = data.heightCm;
    this.weightKg = data.weightKg;
    this.preferredFoot = data.preferredFoot;
    this.dataTier = data.dataTier;
  }
}
