import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': 'ts-jest' },
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  moduleNameMapper: {
    '^@fas/shared$': '<rootDir>/../../libs/shared/src/index.ts',
    '^jwks-rsa$': '<rootDir>/test/__mocks__/jwks-rsa.ts',
  },
};

export default config;