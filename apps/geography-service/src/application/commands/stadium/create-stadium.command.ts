export class CreateStadiumCommand {
  public readonly name: string;
  public readonly cityId: string;
  public readonly capacity?: number;

  constructor(data: { name: string; cityId: string; capacity?: number }) {
    this.name = data.name;
    this.cityId = data.cityId;
    this.capacity = data.capacity;
  }
}
