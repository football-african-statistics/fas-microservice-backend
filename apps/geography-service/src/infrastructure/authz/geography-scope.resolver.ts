import { ExecutionContext, Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  argString,
  EditorialScopeRegistry,
  EditorialScopeResolver,
  ResolvedResourceScope,
} from '@fas/shared';
import { CountryOrmEntity } from '../persistence/postgres/entities/country.orm-entity';
import { CityOrmEntity } from '../persistence/postgres/entities/city.orm-entity';
import { StadiumOrmEntity } from '../persistence/postgres/entities/stadium.orm-entity';
import { FederationOrmEntity } from '../persistence/postgres/entities/federation.orm-entity';
import { FeaturedCountryOrmEntity } from '../persistence/postgres/entities/featured-country.orm-entity';

const OPERATIONS = new Set([
  'countryUpdate',
  'countryDelete',
  'cityCreate',
  'cityUpdate',
  'cityDelete',
  'stadiumCreate',
  'stadiumUpdate',
  'stadiumDelete',
  'federationCreate',
  'federationUpdate',
  'federationDelete',
  'featuredCountryCreate',
  'featuredCountryUpdate',
  'featuredCountryDelete',
]);

/** Resolves country scope from geography's own persisted entities. */
@Injectable()
export class GeographyScopeResolver implements EditorialScopeResolver, OnModuleInit {
  constructor(
    private readonly dataSource: DataSource,
    private readonly registry: EditorialScopeRegistry,
  ) {}

  onModuleInit() {
    this.registry.register(this);
  }

  supports(resource: string): boolean {
    return OPERATIONS.has(resource);
  }

  async resolve(
    resource: string,
    args: Record<string, unknown>,
  ): Promise<ResolvedResourceScope | null> {
    const id = argString(args, 'id');
    const inputCountryId = argString(args, 'countryId');

    switch (resource) {
      case 'countryUpdate':
      case 'countryDelete':
        return this.countryScope(id, 'country', id);
      case 'cityCreate':
        return this.countryScope(inputCountryId, 'city');
      case 'cityUpdate':
      case 'cityDelete': {
        const city = await this.repo(CityOrmEntity).findOne({ where: { id } });
        if (!city) return null;
        const base = await this.countryScope(city.countryId, 'city', city.id);
        if (inputCountryId && inputCountryId !== city.countryId) {
          const target = await this.countryScope(inputCountryId, 'city', city.id);
          return base && target ? { ...base, additional: [target] } : null;
        }
        return base;
      }
      case 'stadiumCreate':
        return this.cityCountryScope(inputCityId(args), 'stadium');
      case 'stadiumUpdate':
      case 'stadiumDelete': {
        const stadium = await this.repo(StadiumOrmEntity).findOne({ where: { id } });
        if (!stadium) return null;
        const base = await this.cityCountryScope(stadium.cityId, 'stadium', stadium.id);
        const newCityId = argString(args, 'cityId');
        if (newCityId && newCityId !== stadium.cityId) {
          const target = await this.cityCountryScope(newCityId, 'stadium', stadium.id);
          return base && target ? { ...base, additional: [target] } : null;
        }
        return base;
      }
      case 'federationCreate':
        return inputCountryId ? this.countryScope(inputCountryId, 'federation') : null;
      case 'federationUpdate':
      case 'federationDelete': {
        const federation = await this.repo(FederationOrmEntity).findOne({ where: { id } });
        if (!federation?.countryId) return null;
        const base = await this.countryScope(federation.countryId, 'federation', federation.id);
        if (inputCountryId && inputCountryId !== federation.countryId) {
          const target = await this.countryScope(inputCountryId, 'federation', federation.id);
          return base && target ? { ...base, additional: [target] } : null;
        }
        return base;
      }
      case 'featuredCountryCreate':
        return this.countryScope(inputCountryId, 'featured_country');
      case 'featuredCountryUpdate':
      case 'featuredCountryDelete': {
        const featured = await this.repo(FeaturedCountryOrmEntity).findOne({ where: { id } });
        if (!featured) return null;
        const base = await this.countryScope(featured.countryId, 'featured_country', featured.id);
        if (inputCountryId && inputCountryId !== featured.countryId) {
          const target = await this.countryScope(inputCountryId, 'featured_country', featured.id);
          return base && target ? { ...base, additional: [target] } : null;
        }
        return base;
      }
      default:
        return null;
    }
  }

  private repo<T extends object>(entity: new () => T) {
    return this.dataSource.getRepository(entity);
  }

  private async countryScope(
    countryId?: string,
    entityType?: string,
    entityId?: string,
  ): Promise<ResolvedResourceScope | null> {
    if (!countryId) return null;
    const country = await this.repo(CountryOrmEntity).findOne({ where: { id: countryId } });
    if (!country?.isoCode) return null;
    return {
      entityType,
      entityId,
      countryCode: country.isoCode.toUpperCase(),
    };
  }

  private async cityCountryScope(
    cityId?: string,
    entityType?: string,
    entityId?: string,
  ): Promise<ResolvedResourceScope | null> {
    if (!cityId) return null;
    const city = await this.repo(CityOrmEntity).findOne({ where: { id: cityId } });
    if (!city) return null;
    return this.countryScope(city.countryId, entityType, entityId);
  }
}

function inputCityId(args: Record<string, unknown>): string | undefined {
  return argString(args, 'cityId');
}

// Keep the execution-context parameter in the interface signature without
// making it part of the service logic.
export type GeographyScopeContext = ExecutionContext;
