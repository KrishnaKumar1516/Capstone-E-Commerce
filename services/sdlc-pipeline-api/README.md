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

## Jira issue creation

When a story is submitted with source `Jira`, the API creates a Jira issue before persisting the workflow story. The returned Jira key is stored as the story source key and a `Jira issue linked` audit event is recorded. If Jira rejects the request, no workflow story is created. If Jira succeeds but PostgreSQL fails, the API reports the Jira key so an administrator can reconcile the unlinked issue.

Configure these settings on the API host; never send Jira credentials from the browser:

| Setting                      | Description                                                                      |
| ---------------------------- | -------------------------------------------------------------------------------- |
| `JIRA_DEPLOYMENT`            | `cloud` or `data_center`; select the applicable deployment for this API instance |
| `JIRA_BASE_URL`              | Jira site URL, including any Data Center context path                            |
| `JIRA_PROJECT_KEY`           | Project key in which new issues are created (for example `COM`)                  |
| `JIRA_ISSUE_TYPE`            | Issue type name; defaults to `Story`                                             |
| `JIRA_EMAIL`                 | Jira Cloud account email                                                         |
| `JIRA_API_TOKEN`             | Jira Cloud API token                                                             |
| `JIRA_PERSONAL_ACCESS_TOKEN` | Jira Data Center personal access token                                           |

Cloud uses REST API v3 with email/API-token Basic authentication and Atlassian Document Format descriptions. Data Center uses REST API v2 with a Bearer personal access token and plain-text descriptions. Set only the credential pair required for the selected deployment. The local web app uses `VITE_API_MODE=live`, `VITE_API_BASE_URL=/api`, and `VITE_JIRA_PROJECT_KEY` (keep the project key aligned with `JIRA_PROJECT_KEY`). Use the web app's `.env.example` as a starting point. Without live mode, the preview client does not contact Jira.

For local development, copy the web `.env.example` to `.env.local` in the web service directory. Add the Jira settings to the `Values` object of the ignored `services/sdlc-pipeline-api/local.settings.json`, then restart the Functions host. Configure Cloud with `JIRA_DEPLOYMENT=cloud`, `JIRA_EMAIL`, and `JIRA_API_TOKEN`; configure Data Center with `JIRA_DEPLOYMENT=data_center` and `JIRA_PERSONAL_ACCESS_TOKEN`. The API still requires its configured PostgreSQL schema and Azure Functions host storage before live story submission can complete.

## Routes

See `openapi.yaml` for route and payload contracts. The authenticated spec is also available at `GET /api/openapi.json`. Artifacts are downloaded through Blob Storage and returned as bytes with a conservative content-type allowlist and `nosniff`.
