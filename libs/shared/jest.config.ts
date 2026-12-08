import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': 'ts-jest' },
  testEnvironment: 'node',
// jwks-rsa@4 expone ESM; la estrategia solo se prueba por su configuración pura.
moduleNameMapper: {
  '^jwks-rsa$': '<rootDir>/src/auth/strategies/jwks-rsa.mock.ts',
},
};

export default config;
