import { GraphQLScalarType, Kind, ValueNode } from 'graphql';

/**
 * A calendar date without time, serialized as an ISO `YYYY-MM-DD` string.
 *
 * Postgres `date` columns are read by TypeORM as either a `"YYYY-MM-DD"` string
 * or (occasionally) a `Date`. The built-in `DateTime` scalar chokes on the
 * former, which is why queries selecting dateOfBirth / contractUntil failed.
 * This scalar accepts both and always emits `YYYY-MM-DD`.
 */
function toIsoDate(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    // Use UTC to avoid a timezone shifting the calendar day.
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string') {
    // Already a plain date, or an ISO datetime — keep only the date part.
    return value.slice(0, 10);
  }
  throw new TypeError(`DateOnly cannot serialize value: ${String(value)}`);
}

export const DateOnly = new GraphQLScalarType<string | null, string | null>({
  name: 'DateOnly',
  description: 'A calendar date in ISO `YYYY-MM-DD` format (no time component).',
  serialize: (value: unknown) => toIsoDate(value),
  parseValue: (value: unknown) => toIsoDate(value),
  parseLiteral: (ast: ValueNode) => (ast.kind === Kind.STRING ? ast.value.slice(0, 10) : null),
});
