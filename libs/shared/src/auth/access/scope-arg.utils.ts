/** Helpers shared by service-specific editorial scope resolvers. */
export function arg(args: Record<string, unknown>, name: string): unknown {
  const input = args.input as Record<string, unknown> | undefined;
  return args[name] ?? input?.[name];
}

export function argString(args: Record<string, unknown>, name: string): string | undefined {
  const value = arg(args, name);
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function argInput(args: Record<string, unknown>): Record<string, unknown> {
  return (args.input as Record<string, unknown>) ?? {};
}
