import { composeServices } from '@apollo/composition';
import { Logger } from '@nestjs/common';
import { parse } from 'graphql';
import { request, gql } from 'graphql-request';

const INTROSPECTION_QUERY = gql`
  query {
    _service {
      sdl
    }
  }
`;

export interface SubgraphConfig {
  name: string;
  url: string;
  required?: boolean;
}

interface SupergraphSdlHookOptions {
  update: (supergraphSdl: string) => void;
  healthCheck: (url: string) => Promise<void>;
}

export class ResilientIntrospectAndCompose {
  private readonly logger = new Logger(ResilientIntrospectAndCompose.name);
  private intervalHandle?: ReturnType<typeof setInterval>;
  private lastKnownSdls = new Map<string, string>();
  private lastAvailableServices = '';

  constructor(
    private readonly subgraphs: SubgraphConfig[],
    private readonly pollIntervalInMs = 10000,
  ) {}

  async initialize({
    update,
  }: SupergraphSdlHookOptions): Promise<{ supergraphSdl: string; cleanup: () => Promise<void> }> {
    const supergraphSdl = await this.buildSupergraph();

    this.intervalHandle = setInterval(async () => {
      try {
        const updated = await this.buildSupergraph();
        update(updated);
      } catch (error: any) {
        this.logger.warn(`Poll failed: ${error.message}`);
      }
    }, this.pollIntervalInMs);

    return {
      supergraphSdl,
      cleanup: async () => clearInterval(this.intervalHandle),
    };
  }

  private async fetchSdl(subgraph: SubgraphConfig): Promise<string | null> {
    try {
      const result = await request<{ _service: { sdl: string } }>(
        subgraph.url,
        INTROSPECTION_QUERY,
      );
      const sdl = result._service.sdl;
      this.lastKnownSdls.set(subgraph.name, sdl);
      return sdl;
    } catch {
      const cached = this.lastKnownSdls.get(subgraph.name);
      if (cached) {
        this.logger.warn(`${subgraph.name} unreachable, using cached SDL`);
        return cached;
      }
      this.logger.warn(`${subgraph.name} unreachable and no cached SDL available`);
      return null;
    }
  }

  private async buildSupergraph(): Promise<string> {
    const results = await Promise.all(
      this.subgraphs.map(async (subgraph) => {
        const sdl = await this.fetchSdl(subgraph);
        return { subgraph, sdl };
      }),
    );

    const requiredDown = results.filter(
      ({ subgraph, sdl }) => subgraph.required !== false && sdl === null,
    );
    if (requiredDown.length > 0) {
      throw new Error(
        `Required subgraphs unavailable: ${requiredDown.map((r) => r.subgraph.name).join(', ')}`,
      );
    }

    const available = results
      .filter(({ sdl }) => sdl !== null)
      .map(({ subgraph, sdl }) => ({
        name: subgraph.name,
        url: subgraph.url,
        typeDefs: parse(sdl!),
      }));

    if (available.length === 0) throw new Error('No subgraphs available');

    const { supergraphSdl, errors } = composeServices(available);

    if (errors?.length) {
      throw new Error(`Composition errors: ${errors.map((e) => e.message).join(', ')}`);
    }

    const current = available.map((s) => s.name).join(',');
    if (current !== this.lastAvailableServices) {
      this.logger.log(`Supergraph composed with: ${current}`);
      this.lastAvailableServices = current;
    }
    return supergraphSdl!;
  }
}
