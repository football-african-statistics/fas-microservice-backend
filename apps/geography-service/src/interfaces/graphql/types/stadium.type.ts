import { ObjectType, Field, ID, Int, Float } from '@nestjs/graphql';
import { CityType } from './city.type';

@ObjectType({ description: 'Football stadium' })
export class StadiumType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Stadium name' })
  name!: string;

  @Field(() => CityType, { nullable: true, description: 'City where the stadium is located' })
  city?: CityType;

  @Field(() => Int, { nullable: true, description: 'Seating capacity' })
  capacity?: number;

  @Field(() => Float, { nullable: true, description: 'Latitude in decimal degrees (WGS84)' })
  latitude?: number;

  @Field(() => Float, { nullable: true, description: 'Longitude in decimal degrees (WGS84)' })
  longitude?: number;

  @Field({ description: 'URL-friendly slug' })
  slug!: string;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Update date' })
  updatedAt!: Date;
}
