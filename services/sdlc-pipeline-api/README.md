# SDLC Pipeline API

Azure Functions v4 API (Node.js, TypeScript). Build with `npm run build`, run tests with `npm test`, and start the compiled API locally with Azure Functions Core Tools using `npm start`.

The compiler root is the `services` directory so relative `services/shared` imports compile into the deployment artifact. `package.json` loads `dist/sdlc-pipeline-api/src/functions/*.js` (the actual output for this package's `rootDir: ".."`). Deploy the compiled `dist` output with runtime dependencies; do not rebuild on the server.

## Database collection mapping

The API expects the following PostgreSQL tables; schema creation and migrations belong to the integration phase and are intentionally not included here. Entity fields are camelCase in TypeScript and snake_case in PostgreSQL.

| Collection    | PostgreSQL table | Record fields                                                                                                                                                                             |
| ------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`       | `users`          | `id`, `name`, `email` (unique), `role`, `password_hash`, `created_at`                                                                                                                     |
| `stories`     | `stories`        | shared `StoryRecord` fields (`id`, `title`, `product_area`, `current_stage`, `progress`, `total_stages`, `updated`, `status`, source and story detail fields, `created_at`, `created_by`) |
| `stages`      | `stages`         | `id`, `story_id`, `name`, `status`, `description`, `sequence`, `approved_by`, `approved_at`, `rejection_reason`, `attempt`                                                                |
| `artifacts`   | `artifacts`      | `id`, `story_id`, `stage_id`, `name`, `stage`, `status`, `updated`, `owner`, `verification`, `content_type`, `blob_name`                                                                  |
| `auditEvents` | `audit_events`   | `id`, `event_type`, `story_id`, `actor`, `actor_id`, `reason`, `timestamp`, `metadata` (JSONB)                                                                                            |

Use UUID primary keys for users, stories, artifacts, and audit events; stage IDs are story-scoped stable identifiers. Add `created_at` defaults and an `updated_at` column to tables updated through the generic database interface. Stories/stages and each decision/audit write are committed in database transactions. Add database constraints and indexes for unique user email, foreign keys, stage sequence uniqueness, and common story/timestamp lookups in migrations.

## Authentication and providers

Registration and login return short-lived HS256 bearer tokens. Passwords are stored as salted scrypt hashes. Set `JWT_SIGNING_SECRET` to at least 32 bytes and configure matching issuer/audience values. All routes except health, register, and login require `Authorization: Bearer <token>`.

Local Postgres and Azurite providers are selected only when `AZURE_FUNCTIONS_ENVIRONMENT=Development`. Every other environment requires Azure PostgreSQL and Blob resource endpoints and uses managed identity. No connection string or key fallback is used outside Development.

## Routes

See `openapi.yaml` for route and payload contracts. The authenticated spec is also available at `GET /api/openapi.json`. Artifacts are downloaded through Blob Storage and returned as bytes with a conservative content-type allowlist and `nosniff`.
