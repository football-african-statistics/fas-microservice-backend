import { CountryResolver } from './country.resolver';
import { ContinentResolver } from './continent.resolver';
import { ConfederationResolver } from './confederation.resolver';
import { FederationResolver } from './federation.resolver';
import { AssociationResolver } from './association.resolver';
import { ContinentMapResolver } from './continent-map.resolver';
import { CityResolver } from './city.resolver';
import { StadiumResolver } from './stadium.resolver';
import { FeaturedCountryResolver } from './featured-country.resolver';

export const Resolvers = [
  CountryResolver,
  ContinentResolver,
  ConfederationResolver,
  FederationResolver,
  AssociationResolver,
  ContinentMapResolver,
  CityResolver,
  StadiumResolver,
  FeaturedCountryResolver,
];
