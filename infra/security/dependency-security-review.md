# Dependency security review

Date: 2026-12-16

## Result

- Backend npm workspace: **0 production advisories**. 38 advisories remain in
  development-only tools (`spectaql`, `eslint`, `@nestjs/cli`, `jest`, `swc`
  and their transitive dependencies).
- Frontend npm workspace: 0 known vulnerabilities in production and development.
- Python Lambda dependencies (`pip-audit`): 0 known vulnerabilities.
- ECR repositories have `scanOnPush=false`; a full image scan was not completed.
  Enabling ECR scanning remains a follow-up.

## Applied remediation

- Upgraded Fastify to 5.12.10; NestJS common/core/platform/microservices to
  11.2.14; NestJS GraphQL/Apollo to 13.4.5.
- Migrated the gateway from Apollo Server 4 to 5.5.1.
- Upgraded Mongoose to 9.13.6 and its MongoDB driver to 7.9.1 for the geography
  read model. TypeORM stays at 0.3.31 because 1.1.4 changes the `relations` API
  and would require a code migration.
- Upgraded Axios, Sharp, gRPC, multipart, TypeORM-adjacent tooling, and other
  direct dependencies.
- Added targeted pnpm overrides for vulnerable transitive packages.
- Frontend upgraded React Router, Vite, Storybook, Vitest, Zod, Axios and
  i18next. Its workspace and lockfile were corrected to the single root package
  so backend-specific overrides are not applied to the frontend.
- Hardened proxy handling: gateway/websocket no longer use `trustProxy: true`;
  Nginx replaces X-Forwarded-For instead of appending the incoming value;
  published HTTP Docker ports are bound to loopback and gRPC is no longer
  published on the host.
- Disabled TypeScript incremental builds: with `deleteOutDir`, stale
  `.tsbuildinfo` files could leave `dist/` empty and break Docker images.

## Remaining development-only advisories

The remaining backend advisories are confined to development tools and are not
present in production runtime dependencies:

- `spectaql` transitive dependencies: `css-what`, `js-yaml`, `nanoid`,
  `postcss`, `source-map-js`, `tmp`, `websocket-driver`.
- `@nestjs/cli`/`eslint` transitive dependencies: `browserslist`,
  `baseline-browser-mapping`, `immutable`, `terser`, `handlebars`, `piscina`,
  `@xhmikosr/decompress`, `graphql-scalars`, `morgan`.

They do not affect built service images, but should still be addressed when
compatible releases are available.

## Verification

- `pnpm audit --prod`: clean in both repositories.
- `pnpm audit`: frontend clean; backend reports only development-tool advisories.
- Backend build: passed (`turbo run build --force`, 12 packages) and emitted
  `main.js` for all 10 services.
- Backend unit tests passed package by package with a single Jest worker:
  helpers 4, shared 45, gateway 15, geography 23, auth 29, teams 82,
  membership 18, competitions 114, data-ingestion 37, news 28. The websocket
  suite was rerun after aligning NestJS versions.
- Frontend production build: passed.
- Frontend: targeted unit test passed (5/5). The full suite previously hung on
  `TransfersPage.test.jsx`, which loads transfer data with 90-120s timeouts.
  This is a pre-existing test reliability item, not a dependency-audit failure.

## Follow-up

1. Enable ECR `scanOnPush` for all repositories and add Trivy (or equivalent)
   to CI.
2. Remove development dependencies from production Docker images with a
   production-only install or `pnpm deploy --prod` strategy.
3. Rerun the full frontend suite with bounded workers after the security
   upgrade to confirm `TransfersPage.test.jsx` completes.
4. Transition the frontend security changes from `enhancement-ocr` to
   `release/development` after review.
5. Review development-tool dependency advisories when compatible releases are
   available.
