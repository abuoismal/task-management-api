# Task Management API — Node.js/Express Backend

REST API backend for the Angular task management frontend ([front](https://github.com/abuoismal/front)): admin and user interfaces, task CRUD with assignment, JWT auth, and Swagger documentation.

## Quick start (demo mode — no database or secrets needed)

Prerequisite: Node.js 16 or newer (tested on Node 24).

```bash
git clone https://github.com/abuoismal/tasks-BE-main.git
cd tasks-BE-main
npm ci
npm run demo
```

The API listens on http://localhost:3000 — check http://localhost:3000/health and the Swagger UI at http://localhost:3000/api-docs.

Demo mode uses an in-memory data store seeded with demo accounts and sample tasks. Data resets on every restart; it is for trying the project locally, not for production.

### Demo accounts

| Role  | Email              | Password   |
|-------|--------------------|------------|
| Admin | `admin@demo.local` | `admin1234` |
| User  | `user@demo.local`  | `user1234`  |

Login example:

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@demo.local","password":"admin1234","role":"admin"}'
```

Demo mode is also the automatic fallback when `MONGO_URL` is not set, so plain `npm start` works the same way on a fresh clone.

## Real MongoDB mode

Copy `.env.example` to `.env`, set your own values, then start:

```bash
cp .env.example .env   # set MONGO_URL and a long random JWT_SECRET
npm start              # or: npm run dev  (nodemon auto-reload)
```

| Variable     | Purpose                                                        |
|--------------|----------------------------------------------------------------|
| `PORT`       | HTTP port (default `3000`)                                     |
| `MONGO_URL`  | MongoDB connection string; when unset, demo mode is used       |
| `JWT_SECRET` | Secret used to sign/verify JWTs (required for real deployments; a public demo placeholder is used only in demo mode) |
| `DEMO_MODE`  | Set to `true` to force the in-memory demo store                |

Never commit a real `.env` or real credentials.

## API overview

- `POST /auth/login`, `POST /auth/createAccount` — JWT auth (send the token as `Authorization: Bearer <token>`)
- `GET /auth/users`, `PUT /auth/user-status`, `DELETE /auth/user/:id` — user management (admin)
- `GET /tasks/all-tasks`, `POST /tasks/add-task`, `PUT /tasks/edit-task/:id`, `DELETE /tasks/delete-task/:id` — task management (admin)
- `GET /tasks/user-tasks/:id`, `GET /tasks/task/:id`, `PUT /tasks/complete` — user task views
- `GET /health`, `GET /health/ready` — liveness/readiness (reports `mode: demo` or `mongo`)
- `GET /api-docs` — Swagger UI

## Tech stack

Node.js, Express, MongoDB/Mongoose, JWT (jsonwebtoken), bcryptjs, express-validator, multer uploads, Swagger.

## Limitations

- Demo data is in-memory and resets on restart; demo accounts/passwords and the demo JWT placeholder are public and must never be used in production.
- Task images are stored on local disk (`images/`) in MongoDB mode.
