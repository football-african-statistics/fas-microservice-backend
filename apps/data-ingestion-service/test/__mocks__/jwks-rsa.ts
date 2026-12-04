/**
 * Manual mock for jwks-rsa to avoid loading jose (ESM) in Jest.
 */
export const passportJwtSecret = (() => () => 'mock-secret') as any;
export const JwksClient = (() => ({})) as any;
