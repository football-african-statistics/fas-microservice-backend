import { GraphQLError, ValidationContext, ValidationRule, DocumentNode } from 'graphql';

const DEFAULT_MAX_DEPTH = 8;
const MAX_ALLOWED_DEPTH = 20;

/** Reads GRAPHQL_MAX_DEPTH; invalid/empty values fall back to a safe default. */
export function configuredMaxDepth(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.GRAPHQL_MAX_DEPTH?.trim();
  if (!raw) return DEFAULT_MAX_DEPTH;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > MAX_ALLOWED_DEPTH) {
    return DEFAULT_MAX_DEPTH;
  }
  return value;
}

interface FragmentDefinition {
  selectionSet: any;
}

/**
 * Introspection queries (Apollo/Playground/docs) are tooling, not domain
 * operations. They may legitimately exceed the client query limit, so they
 * are exempt only when every top-level field is a meta field (__schema,
 * __type, etc.). A normal operation cannot bypass the limit by adding
 * __typename to one field.
 */
function isIntrospectionOperation(operation: any): boolean {
  const selections = operation?.selectionSet?.selections ?? [];
  return (
    selections.length > 0 &&
    selections.every(
      (selection: any) =>
        selection.kind === 'Field' && String(selection.name?.value ?? '').startsWith('__'),
    )
  );
}

/**
 * Calculates the deepest field path of an operation. Inline fragments and
 * named fragment spreads do not add a level themselves; only fields do.
 */
export function operationDepth(operation: any, fragments: Map<string, FragmentDefinition>): number {
  let maxDepth = 0;

  const walk = (selectionSet: any, depth: number, visitedFragments: Set<string>) => {
    if (!selectionSet?.selections) return;
    for (const selection of selectionSet.selections) {
      if (selection.kind === 'Field') {
        const nextDepth = depth + 1;
        maxDepth = Math.max(maxDepth, nextDepth);
        if (selection.selectionSet) {
          walk(selection.selectionSet, nextDepth, visitedFragments);
        }
      } else if (selection.kind === 'InlineFragment') {
        walk(selection.selectionSet, depth, visitedFragments);
      } else if (selection.kind === 'FragmentSpread') {
        const name = selection.name.value;
        if (visitedFragments.has(name)) continue;
        const fragment = fragments.get(name);
        if (!fragment) continue;
        const nextVisited = new Set(visitedFragments);
        nextVisited.add(name);
        walk(fragment.selectionSet, depth, nextVisited);
      }
    }
  };

  walk(operation.selectionSet, 0, new Set());
  return maxDepth;
}

export function documentDepth(document: DocumentNode): number {
  const fragments = new Map<string, FragmentDefinition>();
  for (const definition of document.definitions) {
    if (definition.kind === 'FragmentDefinition') {
      fragments.set(definition.name.value, { selectionSet: definition.selectionSet });
    }
  }
  let max = 0;
  for (const definition of document.definitions) {
    if (definition.kind === 'OperationDefinition' && !isIntrospectionOperation(definition)) {
      max = Math.max(max, operationDepth(definition, fragments));
    }
  }
  return max;
}

/**
 * GraphQL validation rule that rejects operations deeper than `maxDepth`.
 * Apollo runs this alongside its default validation rules.
 */
export function createDepthLimitRule(maxDepth: number): ValidationRule {
  return (context: ValidationContext) => ({
    Document(node: DocumentNode) {
      const fragments = new Map<string, FragmentDefinition>();
      for (const definition of node.definitions) {
        if (definition.kind === 'FragmentDefinition') {
          fragments.set(definition.name.value, { selectionSet: definition.selectionSet });
        }
      }
      for (const definition of node.definitions) {
        if (definition.kind !== 'OperationDefinition') continue;
        if (isIntrospectionOperation(definition)) continue;
        const actualDepth = operationDepth(definition, fragments);
        if (actualDepth > maxDepth) {
          context.reportError(
            new GraphQLError(
              `Query depth ${actualDepth} exceeds the maximum allowed depth of ${maxDepth}.`,
              {
                nodes: definition,
                extensions: {
                  code: 'GRAPHQL_QUERY_DEPTH_EXCEEDED',
                  maxDepth,
                  actualDepth,
                },
              },
            ),
          );
        }
      }
    },
  });
}

export const GRAPHQL_DEPTH_DEFAULTS = {
  maxDepth: DEFAULT_MAX_DEPTH,
  hardLimit: MAX_ALLOWED_DEPTH,
};
