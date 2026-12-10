/**
 * Error details for logs and persistence. Axios/Node failures such as
 * AggregateError often have an empty `message`; preserve code/cause instead of
 * storing a blank string.
 */
export function formatError(error: unknown): string {
  if (error instanceof Error) {
    const parts: string[] = [];
    if (error.name && error.name !== 'Error') parts.push(error.name);
    if (error.message?.trim()) parts.push(error.message.trim());

    const code = (error as any).code;
    if (code) parts.push(`code=${code}`);

    const cause = (error as any).cause;
    if (cause && cause !== error) parts.push(`cause=${formatError(cause)}`);

    if (error instanceof AggregateError && Array.isArray(error.errors)) {
      const nested = error.errors.map((item) => formatError(item)).filter(Boolean);
      if (nested.length) parts.push(`errors=${nested.join('; ')}`);
    }

    return parts.join(' | ') || error.name || 'Unknown error';
  }

  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

/** True for short network/TLS failures that are safe to retry in-process. */
export function isTransientNetworkError(error: unknown): boolean {
  const details = formatError(error);
  return /ECONNRESET|ETIMEDOUT|ECONNREFUSED|EPIPE|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|UND_ERR_(CONNECT_TIMEOUT|SOCKET)|socket hang up|network (error|socket)|socket.*disconnected|TLS|timed?\s*out/i.test(
    details,
  );
}
