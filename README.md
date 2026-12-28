# Campus Issue Tracker

A small full-stack application where students report, track, update, and close campus issues.
React (Vite + TypeScript) frontend consuming a Java Spring Boot REST API backed by PostgreSQL.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Vitest, React Testing Library |
| Backend | Java 17+, Spring Boot 3.5 (Web, Data JPA, Validation, Security), Flyway |
| Database | PostgreSQL 16 (Docker Compose) |
| Build | Maven Wrapper (`./mvnw`), npm, Docker Compose |

## Quick start

See [Full setup instructions](#running-the-app) below.

## Project layout

```
backend/    Spring Boot REST API, Flyway migrations, automated tests
frontend/   React SPA, Vitest component & API tests
docker-compose.yml  PostgreSQL + backend + frontend (optional)
docs/       PDF report
```
