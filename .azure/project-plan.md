# Project Plan

**Status**: Awaiting Integration
**Created**: 2026-12-01
**Mode**: NEW

---

## 1. Project Overview

**Goal**: Build an auditable SDLC workflow application that takes user stories through a sequential, human-approved pipeline using GitHub Copilot agents and available Jira/GitHub integrations.

**App Type**: SPA + API

**API Login**: Yes

**Mode**: NEW

**Deployment Plan**: No deployment plan found

---

## 2. Backend - Azure Functions

| Component | Technology |
|-----------|-----------|
| **Language** | TypeScript |
| **Runtime** | Node |
| **Framework** | Azure Functions |
| **Package Manager** | npm |
| **Test Runner** | vitest |
| **Mocking Library** | vi.mock |
| **Test Command** | npm test |
| **Orchestration** | docker-compose |

---

## 3. Frontend - Web App

| Component | Technology |
|-----------|-----------|
| **Language** | TypeScript |
| **Framework** | React + Vite |
| **Package Manager** | npm |
| **Test Runner** | vitest |
| **Mocking Library** | vi.mock |
| **Test Command** | npm test |

---

## 4. Services Required

| Azure Service | Role in App | Environment Variable | Default Value (Local) | Classification |
|---------------|------------|---------------------|----------------------|----------------|
| PostgreSQL | Durable pipeline state, approved-stage records, retry lineage, and audit events | DATABASE_URL | postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/sdlcpipeline | Essential |
| Blob Storage | Uploaded Word documents and generated stage artifacts | STORAGE_CONNECTION_STRING | UseDevelopmentStorage=true | Essential |
| Azure Functions Storage | Azure Functions host storage and AzureWebJobsStorage | STORAGE_CONNECTION_STRING | UseDevelopmentStorage=true | Essential |

---

## 5. Prerequisites

### Run

| Tool | Service(s) | Installed | Version |
|------|------------|-----------|---------|
| Node.js | frontend, backend | ✅ | v26.13.0 |
| npm | frontend, backend | ✅ | 11.20.0 |
| Azure Functions Core Tools | backend | ❓ | Unconfirmed |

### Debug

| Tool | Service(s) | Installed | Version |
|------|------------|-----------|---------|
| Docker | PostgreSQL, Blob Storage | ❓ | Unconfirmed |
| Docker Compose | PostgreSQL, Blob Storage | ❓ | Unconfirmed |
| Edge | frontend | ✅ | Installed |
| `ms-azuretools.vscode-azurefunctions` | backend | ✅ | Installed |

Before proceeding, double-check all ❓ tools are installed and available, including Azure Functions Core Tools and local container tooling.

---

## 6. Design System & UI

**Component Library**: Fluent UI v9

**Style Direction**: A modern, data-dense engineering console with restrained elevation, 8px radii, compact tables, clear approval affordances, and a calm enterprise palette.

**Typography**: Segoe UI Variable, Segoe UI, system-ui

### Color Palette

| Token | Hex | Usage |
|-------|-----|-------|
| `primary` | `#2457D6` | Primary buttons, active pipeline steps, selected navigation, links |
| `accent`  | `#0F8B8D` | Ready-stage highlights, Jira/GitHub integration accents, status illustrations |
| `surface` | `#F4F7FC` | Application page background |
| `text`    | `#172033` | Headings and body text |
| `muted`   | `#68738A` | Metadata, timestamps, captions, inactive navigation |
| `border`  | `#D8DFEA` | Dividers, table rules, input and card borders |

### Pages

| Page | Route | Purpose | Layout |
|------|-------|---------|--------|
| Pipeline Dashboard | `/` | Review active stories and the overall progress of each SDLC stage | header, nav, sidebar, main, kpi, table, actions |
| Story Intake | `/stories/new` | Capture a source story and start the sequential workflow | header, nav, sidebar, main, form, action-bar |
| Story Detail | `/stories/:storyId` | Inspect a story, approve or reject stage artifacts, and retry the next stage | header, nav, sidebar, main, tabs, two-column(detail+actions), table |
| Audit History | `/audit` | Trace immutable approvals, rejections, retries, and external actions | header, nav, sidebar, main, table, actions |

### Sample Content

```
Pipeline Dashboard — story:
| Story | Product area | Current stage | Progress | Updated |
| US-284 Checkout recovery | Commerce | Architecture Review | 3 of 6 | 28 min ago |
| US-317 Return eligibility | Orders | Implementation | 4 of 6 | 1 hr ago |
| US-295 B2B invoice approval | Admin | Requirements Review | 2 of 6 | 3 hrs ago |
| US-302 Live inventory alert | Catalog | Deployed | 6 of 6 | Yesterday |

Story Intake — field: Story title · US-321 Subscription pause and resume
Story Intake — field: Source: Jira · Source key: COM-321
Story Intake — field: Acceptance criteria: Customers can pause a subscription for 1–3 billing cycles, with prorated billing and confirmation.

Story Detail — stage: Requirements — Status: Approved
Story Detail — stage: Technical Design — Status: Awaiting approval
Story Detail — stage: Implementation — Status: Locked
Story Detail — artifact: requirements.md · technical-design.md · implementation-plan.md
Story Detail — latest action: Maya Chen approved Requirements on 2026-12-01 at 09:42 UTC

Audit History — event:
| Event | Story | Actor | Reason | Timestamp |
| Stage approved | US-284 | Maya Chen | Acceptance criteria complete | 2026-12-01 09:42 UTC |
| Artifact rejected | US-295 | Leo Martins | Missing rollback criteria | 2026-12-01 08:17 UTC |
| Retry started | US-295 | Leo Martins | Added rollback criteria | 2026-12-01 08:31 UTC |
| Jira issue linked | US-317 | System | COM-317 synchronized | 2026-11-30 16:20 UTC |
| GitHub branch created | US-284 | Copilot | feature/us-284-checkout-recovery | 2026-11-30 15:06 UTC |
```

---

## 7. Project Structure

```
project-root/
├── .azure/
│   └── project-plan.md
├── .env.example
├── .gitignore
├── package.json
├── services/
│   ├── sdlc-pipeline-api/
│   │   ├── host.json
│   │   ├── local.settings.json
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── functions/
│   │       ├── domain/
│   │       ├── services/
│   │       ├── middleware/
│   │       └── audit/
│   └── sdlc-pipeline-web/
│       ├── package.json
│       ├── vite.config.ts
│       ├── tsconfig.json
│       └── src/
│           ├── components/
│           ├── pages/
│           ├── services/
│           └── models/
└── docker-compose.yml
```

---

## 8. Route Definitions

| # | Method | Path | Description | Request Body | Response Body | Status Codes |
|---|--------|------|-------------|-------------|--------------|-------------|
| 1 | GET | `/api/health` | Health check | — | `{ status, services }` | 200, 503 |
| 2 | POST | `/api/stories` | Create a story and start the workflow | `{ title, source, sourceKey, acceptanceCriteria }` | `{ storyId, status, currentStage }` | 201, 422 |
| 3 | GET | `/api/stories` | List stories with stage progress | — | `{ stories }` | 200 |
| 4 | GET | `/api/stories/{storyId}` | Get story, stages, artifacts, and available actions | — | `{ story, stages, artifacts, audit }` | 200, 404 |
| 5 | POST | `/api/stories/{storyId}/stages/{stageId}/approve` | Approve an artifact and advance only if the prior gate is complete | `{ reason }` | `{ stage, nextStage, auditEvent }` | 200, 409, 422 |
| 6 | POST | `/api/stories/{storyId}/stages/{stageId}/reject` | Reject an artifact with a required reason | `{ reason }` | `{ stage, auditEvent }` | 200, 409, 422 |
| 7 | POST | `/api/stories/{storyId}/stages/{stageId}/retry` | Start a correction retry with lineage to the prior decision | `{ reason }` | `{ stage, attempt, auditEvent }` | 201, 409, 422 |
| 8 | GET | `/api/stories/{storyId}/artifacts/{artifactId}` | Download or preview an artifact | — | `Binary file or JSON metadata` | 200, 404 |
| 9 | GET | `/api/audit` | Query immutable workflow and integration audit events | `{ storyId?, from?, to?, eventType? }` | `{ events }` | 200, 422 |

---

## 9. Next Steps

1. Run **azure-project-scaffold** to execute this plan
2. Run **azure-project-integrate** to wire the frontend to live data, smoke-test the backend, and create the migrations
3. Run **azure-debug-plan** → **azure-debug-generate** for Docker emulators and VS Code debugging
4. Run the **azure-deploy** agent when ready; it uses **azure-app-onboard** for architecture, cost estimation, IaC generation, provisioning, and health verification
