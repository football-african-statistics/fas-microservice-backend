import { parse } from 'graphql';
import {
  configuredMaxDepth,
  createDepthLimitRule,
  documentDepth,
  GRAPHQL_DEPTH_DEFAULTS,
  operationDepth,
} from './graphql-depth-limit';

describe('GraphQL depth limiting', () => {
  it('reads a valid environment override and falls back safely', () => {
    expect(configuredMaxDepth({ GRAPHQL_MAX_DEPTH: '7' })).toBe(7);
    expect(configuredMaxDepth({})).toBe(GRAPHQL_DEPTH_DEFAULTS.maxDepth);
    expect(configuredMaxDepth({ GRAPHQL_MAX_DEPTH: '0' })).toBe(GRAPHQL_DEPTH_DEFAULTS.maxDepth);
    expect(configuredMaxDepth({ GRAPHQL_MAX_DEPTH: '999' })).toBe(GRAPHQL_DEPTH_DEFAULTS.maxDepth);
    expect(configuredMaxDepth({ GRAPHQL_MAX_DEPTH: 'nope' })).toBe(GRAPHQL_DEPTH_DEFAULTS.maxDepth);
  });

  it('counts field depth but not fragment spreads', () => {
    const doc = parse(`
      query Deep {
        continent {
          country {
            federation {
              teams {
                players {
                  name
                }
              }
            }
          }
        }
      }
    `);
    expect(documentDepth(doc)).toBe(6);
  });

  it('includes named fragments in the depth calculation', () => {
    const doc = parse(`
      query WithFragment {
        team { ...TeamFields }
      }
      fragment TeamFields on Team {
        players { name }
      }
    `);
    expect(documentDepth(doc)).toBe(3);
  });

  it('reports an error with an explicit code when the limit is exceeded', () => {
    const doc = parse(`
      query TooDeep {
        a { b { c { d { e { f { g { h { i } } } } } } } }
      }
    `);
    const errors: any[] = [];
    const rule = createDepthLimitRule(5);
    const visitor = rule({
      reportError: (error: any) => errors.push(error),
    } as any) as any;
    visitor.Document(doc);
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('exceeds the maximum allowed depth of 5');
    expect(errors[0].extensions.code).toBe('GRAPHQL_QUERY_DEPTH_EXCEEDED');
  });

  it('does not report a query at the configured depth', () => {
    const doc = parse(`query Ok { a { b { c { d { e } } } } }`);
    const errors: any[] = [];
    const rule = createDepthLimitRule(5);
    const visitor = rule({
      reportError: (error: any) => errors.push(error),
    } as any) as any;
    visitor.Document(doc);
    expect(errors).toHaveLength(0);
  });

  it('exempts introspection operations used by playground and docs', () => {
    const doc = parse(`
      query IntrospectionQuery {
        __schema { types { name fields { name type { name ofType { name ofType { name } } } } } }
      }
    `);
    expect(documentDepth(doc)).toBe(0);
    const errors: any[] = [];
    const visitor = createDepthLimitRule(3)({
      reportError: (error: any) => errors.push(error),
    } as any) as any;
    visitor.Document(doc);
    expect(errors).toHaveLength(0);
  });

  it('does not let a normal query bypass the limit by adding __typename', () => {
    const doc = parse(`
      query Mixed { __typename a { b { c { d { e } } } } }
    `);
    const errors: any[] = [];
    const visitor = createDepthLimitRule(3)({
      reportError: (error: any) => errors.push(error),
    } as any) as any;
    visitor.Document(doc);
    expect(errors).toHaveLength(1);
  });

  it('keeps the reference calculation stable for a federation example', () => {
    const doc = parse(`
      query CountryHierarchy {
        country {
          federation {
            teams {
              players {
                statistics { goals }
              }
            }
          }
        }
      }
    `);
    const operation: any = doc.definitions[0];
    expect(operationDepth(operation, new Map())).toBe(6);
  });
});
