# Campus Issue Tracker

A full-stack application where students report, track, update, and close campus issues, and admins
can also delete them. Built with a **React + TypeScript (Vite)** frontend, a **Java Spring Boot** REST
API, and **PostgreSQL** persistence via Spring Data JPA + Flyway.

## Features

- Create, list, get, partially update (`PATCH`), close, and delete issues
- Issue fields: `id`, `title`, `description`, `status` (`OPEN`/`IN_PROGRESS`/`CLOSED`),
  `priority` (`LOW`/`MEDIUM`/`HIGH`), `createdAt`, `updatedAt`
- Status filter, case-insensitive search across title and description, **pagination and sorting**
  (`page`, `size`, `sortBy`, `sortDir`) on both API and UI
- Server-side Bean Validation and consistent JSON errors for validation, missing records, invalid
  query parameters, malformed JSON, and unsupported methods (400 / 401 / 403 / 404 / 405 / 500)
- Basic authentication with role-based access (`STUDENT` can read/create/update; `ADMIN` can delete)
- Flyway schema + seed migration so PostgreSQL is ready on first boot
- React UI with loading, error, and explicit empty-list states; confirmation dialogs for close/delete
  plus optimistic updates with rollback
- Automated tests: 24 backend tests, 16 frontend tests, plus an end-to-end API smoke script

## Repository

- **Local repository URL:** `/Users/akshat/Documents/Default Project/Assignment` (Git, branch `main`)
- No remote is configured. To publish: `git remote add origin <YOUR_REPO_URL> && git push -u origin main`
- History uses feature branches merged into `main` (`feat/backend-api`, `feat/frontend-ui`,
  `feat/docker-and-docs`).

## Project layout

```
backend/                 Spring Boot REST API
  pom.xml                  Dependencies, Java 17 target
  mvnw, .mvn/wrapper/      Maven Wrapper (no local Maven install needed)
  src/main/resources/
    application.yml        Config with environment-variable overrides
    db/migration/          V1 schema, V2 seed data (Flyway)
  src/test/                MockMvc, JPA, and query-parser tests
frontend/                 React + TypeScript SPA
  src/api.ts               Fetch client, query builder, typed ApiError
  src/components/          IssueList, IssueForm, IssueFilters, ConfirmDialog, Login, Badges
  src/*.test.ts(x)         Vitest + React Testing Library tests
docker-compose.yml         PostgreSQL 16 + backend + frontend (nginx)
scripts/smoke-test.sh      End-to-end HTTP API verification
docs/Campus_Issue_Tracker_Report.pdf   Submitted project report
```

## Prerequisites

- **Option A (recommended):** Docker + Docker Compose only
- **Option B (local development):** Java 17+, PostgreSQL 14+, Node.js 20+ / npm

## One-command setup (Docker Compose)

```bash
docker compose up --build
```

This starts PostgreSQL 16, applies the Flyway migrations and seed data, builds and starts the Spring
Boot API, and serves the React frontend through nginx:

- Frontend: <http://localhost:3000>
- API: <http://localhost:8080/api/issues>
- Health check: <http://localhost:8080/api/health>
- PostgreSQL: `localhost:5432`, database `campus_issues`, user `postgres`, password `postgres`

Stop with `docker compose down` (add `-v` to remove the database volume).

## Local development (without Docker)

```bash
# 1. Create the database (adjust credentials for your local PostgreSQL)
createdb campus_issues

# 2. Start the API (Flyway creates schema and seeds 8 issues on startup)
cd backend
./mvnw spring-boot:run

# 3. In another terminal, start the React dev server (proxies /api to :8080)
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. Override defaults with environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `jdbc:postgresql://localhost:5432/campus_issues` | JDBC URL |
| `DATABASE_USER` / `DATABASE_PASSWORD` | `postgres` / `postgres` | PostgreSQL credentials |
| `SERVER_PORT` | `8080` | API port |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Allowed browser origins |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | `admin` / `admin123` | Admin account |
| `STUDENT_USERNAME` / `STUDENT_PASSWORD` | `student` / `student123` | Student account |

### Demo accounts

| Username | Password | Role | Permissions |
| --- | --- | --- | --- |
| `student` | `student123` | `STUDENT` | Read, create, update/close issues |
| `admin` | `admin123` | `ADMIN` | All of the above + delete issues |

Credentials are sent via HTTP Basic Auth (`Authorization: Basic <base64(user:pass)>`). Passwords are
encoded with BCrypt in memory at startup; change the defaults via environment variables for any
non-demo deployment.

## REST API

Base path: `/api/issues`. All endpoints except `/api/health` require Basic authentication.

| Method & path | Description | Success |
| --- | --- | --- |
| `GET /api/issues` | List with `status`, `q`, `page`, `size`, `sortBy`, `sortDir` | `200` `PagedResponse` |
| `GET /api/issues/{id}` | Get one issue | `200` `Issue` |
| `POST /api/issues` | Create an issue | `201` + `Location` header |
| `PATCH /api/issues/{id}` | Partial update (any subset of fields) | `200` `Issue` |
| `DELETE /api/issues/{id}` | Delete an issue (`ADMIN` only) | `204` |
| `GET /api/health` | Public health check | `200` `{"status":"UP"}` |

**Query parameters for `GET /api/issues`:** `status` (`OPEN|IN_PROGRESS|CLOSED`), `q` (literal,
case-insensitive search in title/description), `page` (0-based, default `0`), `size` (`1..100`,
default `10`), `sortBy` (`id|title|status|priority|createdAt|updatedAt`, default `createdAt`),
`sortDir` (`asc|desc`, default `desc`). `sortBy` is whitelisted to prevent arbitrary ordering.

### API examples

```bash
# List page 0 (3 items), filtered, sorted by title ascending
curl -u student:student123 \
  'http://localhost:8080/api/issues?status=OPEN&q=projector&page=0&size=3&sortBy=title&sortDir=asc'

# Create an issue
curl -i -u student:student123 -X POST http://localhost:8080/api/issues \
  -H 'Content-Type: application/json' \
  -d '{"title":"Broken projector in Science Hall 204","description":"Will not power on","priority":"HIGH"}'

# Update / close an issue
curl -u student:student123 -X PATCH http://localhost:8080/api/issues/1 \
  -H 'Content-Type: application/json' \
  -d '{"status":"CLOSED","priority":"LOW"}'

# Delete (admin only)
curl -u admin:admin123 -X DELETE http://localhost:8080/api/issues/1
```

**Successful list response:**

```json
{
  "items": [
    {
      "id": 2,
      "title": "Wi-Fi dead zone in the north library annex",
      "description": "Students on the second floor ...",
      "status": "IN_PROGRESS",
      "priority": "HIGH",
      "createdAt": "2026-12-24T10:36:28.774400Z",
      "updatedAt": "2026-12-26T10:36:28.774400Z"
    }
  ],
  "page": 0,
  "size": 10,
  "totalElements": 1,
  "totalPages": 1,
  "last": true,
  "sort": "createdAt,desc"
}
```

**Consistent error response** (example: validation failure):

```json
{
  "timestamp": "2026-12-28T10:36:34.546350Z",
  "status": 400,
  "error": "Bad Request",
  "code": "VALIDATION_ERROR",
  "message": "Request body failed validation",
  "path": "/api/issues",
  "fieldErrors": [
    { "field": "description", "message": "description is required" },
    { "field": "title", "message": "title is required" }
  ]
}
```

Error codes: `VALIDATION_ERROR`, `MALFORMED_REQUEST`, `INVALID_QUERY_PARAMETER`, `UNAUTHORIZED`,
`FORBIDDEN`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`, `INTERNAL_ERROR`.

## Running the tests

```bash
# Backend: 24 tests (controllers, repository/service integration, query parser)
cd backend && ./mvnw test

# Frontend: 16 tests (Vitest + React Testing Library: API client, IssueList, App flows)
cd frontend && npm ci && npm test
npm run build   # TypeScript check + production bundle

# Live end-to-end API smoke test (requires running backend + PostgreSQL)
BASE_URL=http://localhost:8080 ./scripts/smoke-test.sh
```

## Edge cases handled

- **Zero-item / empty list:** API returns `items: []`, `totalElements: 0`, `totalPages: 0`; the UI
  renders an explicit empty state (with "Clear filters" or "Report an issue") instead of an empty
  table or crash. Verified in `IssueControllerTest.listReturnsEmptyPageGracefully`,
  `IssueRepositoryTest.returnsEmptyPageWhenNoIssuesMatch`, `IssueList.test.tsx`, and `App.test.tsx`.
- Blank/overlong fields, whitespace-only updates, invalid enums, malformed JSON -> `400` with
  field-specific or code-specific JSON errors.
- Invalid pagination/sort parameters (negative page, `size > 100`, unknown sort column) -> `400`.
- Search treats `%` and `_` as literal characters (escaped in the LIKE pattern), avoiding wildcard
  injection.
- Missing IDs on GET/PATCH/DELETE -> `404`; unauthenticated -> `401`; student DELETE -> `403`.
- Deleting the last item on a page > 0 steps back one page; race conditions on filter changes are
  avoided with `AbortController`; optimistic close/delete rolls back on failure.
