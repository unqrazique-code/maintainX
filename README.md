# MaintainX

A maintenance and work-order management platform for tracking equipment, repair requests,
and spare-parts inventory.

**Flow:** an employee reports a problem with an asset → a manager reviews and approves it →
a work order is created and assigned to a technician → the technician completes the job,
recording any spare parts used → the manager verifies and closes it.

## Features

- **Authentication & roles** — JWT-based login with four roles (Admin, Manager, Technician,
  Employee), each with different permissions enforced on the server.
- **Asset management** — track equipment by code, category, and location.
- **Maintenance requests** — employees report issues; managers approve or reject them.
- **Work orders** — created from approved requests, assigned to technicians, and moved
  through a defined status lifecycle (Open → Assigned → In Progress → Completed → Closed).
- **Spare-parts inventory** — technicians record parts used on a work order. Stock updates
  run inside a database transaction with row-level locking, so concurrent requests can
  never both consume the same unit of stock or push the count below zero.
- **Audit log** — every change is recorded with who made it, when, and the before/after
  values.
- **Dashboard** — live counts of assets, pending requests, open and overdue work orders,
  and average repair time.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| Auth | JWT, bcrypt |
| Testing | Vitest |

## Project structure

```
maintainx/
  server/   Express API, Prisma schema, business logic, tests
  client/   React frontend
```

## Getting started

### Prerequisites
- Node.js 18+
- PostgreSQL

### Backend

```bash
cd server
npm install
cp .env.example .env
```

Fill in `.env` with your database connection string and a JWT secret:

```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/maintainx?schema=public"
JWT_SECRET="your-secret-key"
PORT=4000
CLIENT_ORIGIN="http://localhost:5173"
```

```bash
npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

The API runs on `http://localhost:4000`. The seed script creates a few demo users (all with
password `password123`): `admin@demo.com`, `manager@demo.com`, `tech1@demo.com`,
`tech2@demo.com`, `employee@demo.com`.

### Frontend

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

### Tests

```bash
cd server
npm test
```

Covers the work-order status rules and the inventory consumption logic, including
concurrent-use scenarios.

## Design notes

The two parts of the codebase worth a closer look:

- **`server/src/workflow.ts`** — the allowed work-order status transitions and who may
  perform them, written as pure functions so they're easy to test in isolation from the
  database and HTTP layer.
- **`server/src/routes/inventory.ts`** — stock consumption uses `SELECT ... FOR UPDATE`
  inside a database transaction, so two simultaneous requests for the same part can't both
  read a stale quantity and both succeed.

## Roadmap

Preventive maintenance schedules, photo attachments on requests, technician skill
profiles, multi-site support, and a CI pipeline are natural next additions.

## License

MIT
