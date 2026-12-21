# MaintainX – Maintenance & Work Order Platform

A field-service / maintenance management app:
**report a problem → manager approves → work order created & assigned →
technician completes it, recording any spare parts used → manager verifies & closes.**

Stack: React + TypeScript (Vite) · Node + Express + TypeScript · PostgreSQL · Prisma · JWT auth · Vitest

## What's inside

- **Auth & roles** – signup/login with hashed passwords (bcrypt) and JWT tokens; four roles
  (ADMIN, MANAGER, TECHNICIAN, EMPLOYEE), enforced on the server, not just hidden in the UI.
- **Assets** – the equipment being maintained.
- **Maintenance requests** – employees report problems; managers approve or reject.
- **Work orders** – created from approved requests, assigned to a technician, with a
  status lifecycle (`OPEN → ASSIGNED → IN_PROGRESS → COMPLETED → CLOSED`) enforced in
  `server/src/workflow.ts` and unit-tested.
- **Spare-parts inventory** – the project's "hard part": technicians record parts used on a
  work order, and the stock count is decremented **safely**, even if two technicians try to
  use the last part at the same moment. See `server/src/routes/inventory.ts` — it uses a
  database row lock (`SELECT ... FOR UPDATE`) inside a transaction so two concurrent requests
  can never both read the same stale quantity and both succeed.
- **Audit log** – every change (who, what, old value, new value) is written in the same
  database transaction as the change itself.
- **Dashboard** – counts of assets, pending requests, open/overdue work orders, and average
  repair time.

## Project layout

```
maintainx/
  server/   Express + TypeScript API, Prisma schema, tests
  client/   React + TypeScript frontend (Vite)
```

---

## 1. Run it locally

### Prerequisites
- Node.js 18+ (you have this already)
- PostgreSQL (you have this already, database `maintainx` created)

### Backend

```bash
cd server
npm install
cp .env.example .env
```

Open `.env` and set:
```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/maintainx?schema=public"
JWT_SECRET="any-long-random-string"
PORT=4000
CLIENT_ORIGIN="http://localhost:5173"
```

Then:
```bash
npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

The API runs at `http://localhost:4000`. The seed script creates demo users
(password `password123` for all): `admin@demo.com`, `manager@demo.com`,
`tech1@demo.com`, `tech2@demo.com`, `employee@demo.com`, plus a few assets
and spare parts.

### Frontend

In a **second terminal**:
```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

### Try the full flow
1. Sign in as `employee@demo.com` → Requests → report a problem.
2. Sign in as `manager@demo.com` → approve it → pick a technician → create the work order.
3. Sign in as `tech1@demo.com` → Work Orders → Start work → go to Inventory → record a part
   used on that work order → back to Work Orders → Mark completed.
4. Back as `manager` → Verify & close. Check the Dashboard.

### Run the tests
```bash
cd server
npm test
```
17 tests: the work-order status rules, and the inventory "never go negative, even under
concurrent use" rule.

---

## 2. Push it to GitHub

From the `maintainx` folder (the one containing `server` and `client`):

```bash
git init
```
(skip this if you already ran it)

Create a `.gitignore` **in the `maintainx` root folder** so you never commit secrets or
generated files:

```
node_modules
dist
.env
```

Then:
```bash
git add .
git commit -m "Initial commit: MaintainX maintenance platform"
```

Create a new empty repository on GitHub (github.com → New repository → do **not** add a
README, .gitignore, or license, since you already have files locally). Copy the URL it
gives you, then:

```bash
git remote add origin https://github.com/YOUR-USERNAME/maintainx.git
git branch -M main
git push -u origin main
```

Refresh the GitHub page — your code should be there. From now on, after any change:
```bash
git add .
git commit -m "describe what changed"
git push
```

---

## 3. Deploy it (so you have a live link for your resume)

The simplest free setup: **Render** for the backend + a free Postgres database, and
**Vercel** for the frontend.

### 3a. Database (Render)
1. Go to render.com, sign up with GitHub.
2. New → PostgreSQL. Pick the free tier. Create it.
3. Once it's ready, copy the **Internal Database URL** (or External, if testing from your
   machine) — you'll paste this as `DATABASE_URL` in the next step.

### 3b. Backend (Render)
1. New → Web Service → connect your GitHub repo.
2. Root directory: `server`
3. Build command: `npm install && npx prisma generate && npm run build`
4. Start command: `npx prisma migrate deploy && npm start`
5. Environment variables: `DATABASE_URL` (from 3a), `JWT_SECRET` (any long random string),
   `CLIENT_ORIGIN` (you'll fill this in after step 3c, with your Vercel URL).
6. Deploy. Once live, note the URL, e.g. `https://maintainx-api.onrender.com`.
7. Run the seed once, from your own machine, pointing at the live database:
   ```bash
   DATABASE_URL="<external database url>" npm run db:seed
   ```

### 3c. Frontend (Vercel)
1. Go to vercel.com, sign up with GitHub, import your repo.
2. Root directory: `client`
3. Add an environment variable so the frontend knows where the API is, and update
   `client/src/api.ts` to use it instead of the relative `/api` path:
   ```ts
   const BASE = import.meta.env.VITE_API_URL ?? "/api";
   // ...
   const res = await fetch(`${BASE}${path}`, ...)
   ```
   Set `VITE_API_URL` in Vercel to your Render backend URL + `/api`, e.g.
   `https://maintainx-api.onrender.com/api`.
4. Deploy. Vercel gives you a URL like `https://maintainx.vercel.app`.
5. Go back to Render and set `CLIENT_ORIGIN` to that Vercel URL, then redeploy the backend
   (CORS needs to know which frontend is allowed to call it).

Free-tier Render services sleep after inactivity and take ~30 seconds to wake up on the
first request — that's normal and fine for a resume demo, just mention it if a recruiter
tries it and it looks slow at first.

---

## Where things live

| Path | What |
|---|---|
| `server/prisma/schema.prisma` | Database tables and relations |
| `server/src/workflow.ts` | Work-order status rules (pure logic, unit-tested) |
| `server/src/inventory.ts` | Stock-consumption rule (pure logic, unit-tested) |
| `server/src/routes/inventory.ts` | The transaction + row lock that makes stock updates safe |
| `server/src/routes/*` | REST endpoints (permissions + validation enforced here) |
| `server/src/audit.ts` | Audit log helper |
| `client/src/pages/*` | Screens |

## Not built (good "next steps" to mention in an interview)
Preventive maintenance schedules · photo upload on requests · technician skills/profiles ·
multi-site support · filtered reports · CI pipeline.
