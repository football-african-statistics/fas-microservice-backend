/**
 * Proxy addresses that are allowed to supply X-Forwarded-For.
 *
 * Production traffic reaches the containers through Nginx on the Elastic
 * Beanstalk host, which forwards to loopback-published Docker ports. Docker
 * then presents the host bridge address (typically 172.17.0.1 or 172.18.0.1)
 * as the socket peer. Trusting every hop (`trustProxy: true`) lets an external
 * client spoof `X-Forwarded-For` and bypass IP-based rate limiting.
 *
 * Set TRUSTED_PROXY_RANGES (comma-separated) if the deployment topology uses
 * different proxy addresses. Values may be IPs, CIDR ranges, or Fastify
 * keywords such as `loopback`, `linklocal`, and `uniquelocal`.
 */
export const DEFAULT_TRUSTED_PROXY_RANGES = ['loopback', '172.17.0.0/16', '172.18.0.0/16'] as const;

export function trustedProxyRanges(
  value: string | undefined = process.env.TRUSTED_PROXY_RANGES,
): string[] {
  const configured = (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  return configured.length > 0 ? configured : [...DEFAULT_TRUSTED_PROXY_RANGES];
}

/**
 * Fastify accepts a single string or an array. A one-element array would be
 * treated as a generic array by some versions, so return a scalar when there
 * is only one trusted range.
 */
export function trustedProxySetting(
  value: string | undefined = process.env.TRUSTED_PROXY_RANGES,
): string | string[] {
  const ranges = trustedProxyRanges(value);
  return ranges.length === 1 ? ranges[0] : ranges;
}
