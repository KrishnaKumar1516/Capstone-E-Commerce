# Integration handoff

## Run and build

- API: `services/sdlc-pipeline-api/`; build `npm --prefix services/sdlc-pipeline-api run build`; start `npm --prefix services/sdlc-pipeline-api start` (Azure Functions Core Tools, port `7071`); health `GET /api/health`.
- Web: `services/sdlc-pipeline-web/`; build `npm --prefix services/sdlc-pipeline-web run build`; dev `npm --prefix services/sdlc-pipeline-web run dev` (Vite, port `5173`).
- API auth: bearer JWT is returned by registration/login; `JWT_SIGNING_SECRET` must be configured (minimum 32 bytes), with `JWT_ISSUER`, `JWT_AUDIENCE`, and `JWT_TTL_SECONDS`.

## Frontend integration

- Swap seam in `services/sdlc-pipeline-web/src/api/index.ts` from `mockClient` to the live `ApiClient`; keep pages consuming only `api`.
- Replace/align local mock contracts in `src/api/types.ts` with shared API types.
- Remove `src/api/mockClient.ts`, `src/mocks/*`, local mock-only types, `src/api/previewState.ts`, and `src/components/PreviewStateSwitcher.tsx` after the live client is wired.
- Seed no frontend fixture data in the live API; account registration and current-user state use the auth endpoints below.

## API route inventory

- `GET /api/health`
- `POST /api/stories`
- `GET /api/stories`
- `GET /api/stories/{storyId}`
- `POST /api/stories/{storyId}/stages/{stageId}/approve`
- `POST /api/stories/{storyId}/stages/{stageId}/reject`
- `POST /api/stories/{storyId}/stages/{stageId}/retry`
- `GET /api/stories/{storyId}/artifacts/{artifactId}`
- `GET /api/audit`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/openapi.json` (authenticated OpenAPI contract; not part of the frontend `ApiClient`).

All non-health, non-auth feature routes require a valid user JWT. Mirror the `ApiClient` method signatures and response contracts.

## Persistence and Azure services

- Database: PostgreSQL. Collection/table mapping is documented in `services/sdlc-pipeline-api/README.md` (`users`, `stories`, `stages`, `artifacts`, `audit_events`).
- Migration tool: Knex; migration directory: `services/sdlc-pipeline-api/migrations/` (create/configure during integration). **Create migrations only; NO seed data.**
- Local DB env: `DATABASE_URL`; production DB uses managed identity with `POSTGRES_HOST`, `POSTGRES_DATABASE`, `POSTGRES_USER`, optional `POSTGRES_PORT`.
- Local Blob/Azure Functions host storage: `STORAGE_CONNECTION_STRING` and `AzureWebJobsStorage` use Azurite. Production Blob uses managed identity with `AZURE_STORAGE_ACCOUNT` or `AZURE_STORAGE_BLOB_ENDPOINT`; Functions host storage uses identity-based `AzureWebJobsStorage__blobServiceUri`, `AzureWebJobsStorage__queueServiceUri`, and `AzureWebJobsStorage__tableServiceUri`.
- Essential services: PostgreSQL, Blob Storage, Azure Functions host storage. Enhancement services: none.
- Shared contracts/schemas: `services/shared/types/` and `services/shared/schemas/`; API uses relative imports (`../../../shared/...`) and compiles shared source into its `dist/` output. No tsconfig path alias.

## Build/deploy contract

- Backend `rootDir` is `..`; compiled handler glob is `dist/sdlc-pipeline-api/src/functions/*.js` and is set as package `main`.
- Deploy the prebuilt `dist/` artifact with production dependencies; do not rebuild on the server. Keep runtime imports in `dependencies`; tests/build tools are development-only.
