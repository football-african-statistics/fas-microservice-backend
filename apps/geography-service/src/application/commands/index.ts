import { CreateAssociationHandler } from '@application/commands/association/handler/create-association.handler';
import { DeleteAssociationHandler } from '@application/commands/association/handler/delete-association.handler';
import { UpdateAssociationHandler } from '@application/commands/association/handler/update-association.handler';
import { CreateCityHandler } from '@application/commands/city/handler/create-city.handler';
import { DeleteCityHandler } from '@application/commands/city/handler/delete-city.handler';
import { UpdateCityHandler } from '@application/commands/city/handler/update-city.handler';
import { CreateConfederationHandler } from '@application/commands/confederation/handler/create-confederation.handler';
import { DeleteConfederationHandler } from '@application/commands/confederation/handler/delete-confederation.handler';
import { UpdateConfederationHandler } from '@application/commands/confederation/handler/update-confederation.handler';
import { CreateContinentHandler } from '@application/commands/continent/handler/create-continent.handler';
import { DeleteContinentHandler } from '@application/commands/continent/handler/delete-continent.handler';
import { UpdateContinentHandler } from '@application/commands/continent/handler/update-continent.handler';
import { CreateCountryHandler } from '@application/commands/country/handler/create-country.handler';
import { DeleteCountryHandler } from '@application/commands/country/handler/delete-country.handler';
import { UpdateCountryHandler } from '@application/commands/country/handler/update-country.handler';
import { CreateFederationHandler } from '@application/commands/federation/handler/create-federation.handler';
import { DeleteFederationHandler } from '@application/commands/federation/handler/delete-federation.handler';
import { UpdateFederationHandler } from '@application/commands/federation/handler/update-federation.handler';
import { CreateStadiumHandler } from '@application/commands/stadium/handler/create-stadium.handler';
import { DeleteStadiumHandler } from '@application/commands/stadium/handler/delete-stadium.handler';
import { UpdateStadiumHandler } from '@application/commands/stadium/handler/update-stadium.handler';
import { CreateFeaturedCountryHandler } from '@application/commands/featured-country/handler/create-featured-country.handler';
import { UpdateFeaturedCountryHandler } from '@application/commands/featured-country/handler/update-featured-country.handler';
import { DeleteFeaturedCountryHandler } from '@application/commands/featured-country/handler/delete-featured-country.handler';

export const CommandHandlers = [
  CreateCountryHandler,
  UpdateCountryHandler,
  DeleteCountryHandler,
  CreateContinentHandler,
  UpdateContinentHandler,
  DeleteContinentHandler,
  CreateConfederationHandler,
  UpdateConfederationHandler,
  DeleteConfederationHandler,
  CreateFederationHandler,
  UpdateFederationHandler,
  DeleteFederationHandler,
  CreateAssociationHandler,
  UpdateAssociationHandler,
  DeleteAssociationHandler,
  CreateCityHandler,
  UpdateCityHandler,
  DeleteCityHandler,
  CreateStadiumHandler,
  UpdateStadiumHandler,
  DeleteStadiumHandler,
  CreateFeaturedCountryHandler,
  UpdateFeaturedCountryHandler,
  DeleteFeaturedCountryHandler,
];
