import { GetAssociationByIdHandler } from '@application/queries/association/handler/get-association-by-id.handler';
import { GetAssociationsHandler } from '@application/queries/association/handler/get-associations.handler';
import { GetCitiesHandler } from '@application/queries/city/handler/get-cities.handler';
import { GetCityByIdHandler } from '@application/queries/city/handler/get-city-by-id.handler';
import { GetConfederationByIdHandler } from '@application/queries/confederation/handler/get-confederation-by-id.handler';
import { GetConfederationsHandler } from '@application/queries/confederation/handler/get-confederations.handler';
import { GetContinentMapHandler } from '@application/queries/continent-map/handler/get-continent-map.handler';
import { GetContinentByIdHandler } from '@application/queries/continent/handler/get-continent-by-id.handler';
import { GetContinentsHandler } from '@application/queries/continent/handler/get-continents.handler';
import { GetCountriesHandler } from '@application/queries/country/handler/get-countries.handler';
import { GetCountryByIdHandler } from '@application/queries/country/handler/get-country-by-id.handler';
import { GetFederationByIdHandler } from '@application/queries/federation/handler/get-federation-by-id.handler';
import { GetFederationsHandler } from '@application/queries/federation/handler/get-federations.handler';
import { GetStadiumByIdHandler } from '@application/queries/stadium/handler/get-stadium-by-id.handler';
import { GetStadiumsHandler } from '@application/queries/stadium/handler/get-stadiums.handler';
import { GetFeaturedCountriesHandler } from '@application/queries/featured-country/handler/get-featured-countries.handler';
import { GetFeaturedCountryByIdHandler } from '@application/queries/featured-country/handler/get-featured-country-by-id.handler';

export const QueryHandlers = [
  GetCountriesHandler,
  GetCountryByIdHandler,
  GetContinentsHandler,
  GetContinentByIdHandler,
  GetConfederationsHandler,
  GetConfederationByIdHandler,
  GetFederationsHandler,
  GetFederationByIdHandler,
  GetAssociationsHandler,
  GetAssociationByIdHandler,
  GetContinentMapHandler,
  GetCitiesHandler,
  GetCityByIdHandler,
  GetStadiumsHandler,
  GetStadiumByIdHandler,
  GetFeaturedCountriesHandler,
  GetFeaturedCountryByIdHandler,
];
