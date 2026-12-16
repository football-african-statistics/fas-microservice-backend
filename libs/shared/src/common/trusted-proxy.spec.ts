import { trustedProxyRanges, trustedProxySetting } from './trusted-proxy';

describe('trusted proxy configuration', () => {
  it('does not trust every proxy by default', () => {
    expect(trustedProxyRanges('')).toEqual(['loopback', '172.17.0.0/16', '172.18.0.0/16']);
  });

  it('accepts comma-separated ranges and trims whitespace', () => {
    expect(trustedProxyRanges(' loopback, 10.0.0.0/8 ,,192.168.0.0/16 ')).toEqual([
      'loopback',
      '10.0.0.0/8',
      '192.168.0.0/16',
    ]);
  });

  it('returns a scalar setting for a single proxy range', () => {
    expect(trustedProxySetting('loopback')).toBe('loopback');
  });

  it('returns an array setting for multiple proxy ranges', () => {
    expect(trustedProxySetting('loopback,10.0.0.0/8')).toEqual(['loopback', '10.0.0.0/8']);
  });
});
