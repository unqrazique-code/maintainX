# MaintainX

### Maintenance & Work-Order Management System

Track equipment, manage repair requests, assign work orders, and keep spare-parts
inventory accurate, with role-based access and a full audit trail.

🔗 **Live demo:** [maintain-x-pi.vercel.app](https://maintain-x-pi.vercel.app)
*(Demo logins below. The backend is on a free tier and sleeps after inactivity — the first request after a while can take 30–50 seconds.)*

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat&logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat&logo=prisma&logoColor=white)

---

## Overview

MaintainX models a real maintenance workflow end to end:

**an employee reports a problem with an asset → a manager reviews and approves it → a work order is created and assigned to a technician → the technician completes the job, recording any spare parts used → the manager verifies and closes it.**

### Try it live

| Role | Email | Password |
|---|---|---|
| Manager | `manager@demo.com` | `password123` |
| Technician | `tech1@demo.com` | `password123` |
| Employee | `employee@demo.com` | `password123` |
| Admin | `admin@demo.com` | `password123` |

## Features

- **Authentication & roles** — JWT-based login with four roles (Admin, Manager, Technician, Employee), each with different permissions enforced on the server, not just hidden in the UI.
- **Asset management** — track equipment by code, category, and location.
- **Maintenance requests** — employees report issues; managers approve or reject them.
- **Work orders** — created from approved requests, assigned to technicians, and moved through a defined status lifecycle (`Open → Assigned → In Progress → Completed → Closed`).
- **Spare-parts inventory** — technicians record parts used on a work order. Stock updates run inside a database transaction with row-level locking, so concurrent requests can never both consume the same unit of stock or push the count below zero.
- **Audit log** — every change is recorded with who made it, when, and the before/after values.
- **Dashboard** — live counts of assets, pending requests, open and overdue work orders, and average repair time.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| Auth | JWT, bcrypt |
| Testing | Vitest |
| Deployment | Render (API + database), Vercel (frontend) |

## Project structure

```
maintainx/
  server/   Express API, Prisma schema, business logic, tests
  client/   React frontend
```

## Getting started locally

### Prerequisites
- Node.js 18+
- PostgreSQL

### Backend

```bash
cd server
npm install
cp .env.example .env
```

Fill in `.env` with a database connection string and a JWT secret:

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

The API runs on `http://localhost:4000`. The seed script creates the demo users listed above, plus a few sample assets and spare parts.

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

Covers the work-order status rules and the inventory consumption logic, including concurrent-use scenarios.

## Design notes

Two parts of the codebase worth a closer look:

- **`server/src/workflow.ts`** — the allowed work-order status transitions and who may perform them, written as pure functions so they're easy to test in isolation from the database and HTTP layer.
- **`server/src/routes/inventory.ts`** — stock consumption uses `SELECT ... FOR UPDATE` inside a database transaction, so two simultaneous requests for the same part can't both read a stale quantity and both succeed.

## Roadmap

- Preventive maintenance schedules
- Photo attachments on requests
- Technician skill profiles
- Multi-site support
- CI pipeline

