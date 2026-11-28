<div align="center">

# MEDCORE HMS

### Multi-Hospital Hospital Management System

A role-based Hospital Management System designed to support hospital operations across multiple hospitals, with tenant-aware data access, patient care workflows, laboratory, pharmacy, billing and analytics.

![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![Frontend](https://img.shields.io/badge/Frontend-Vanilla%20JS-F7DF1E?logo=javascript&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![License](https://img.shields.io/badge/License-ISC-blue)

</div>

---

## Contents

- [About the project](#about-the-project)
- [Main features](#main-features)
- [User roles and permissions](#user-roles-and-permissions)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Requirements](#requirements)
- [Installation and local setup](#installation-and-local-setup)
- [Environment variables](#environment-variables)
- [Create the first Super Admin](#create-the-first-super-admin)
- [Run the application](#run-the-application)
- [How to use the system](#how-to-use-the-system)
- [API and health check](#api-and-health-check)
- [Build the frontend](#build-the-frontend)
- [Production deployment checklist](#production-deployment-checklist)
- [Security notes](#security-notes)
- [Troubleshooting](#troubleshooting)
- [Development commands](#development-commands)

---

## About the project

**MEDCORE HMS** is a web-based Hospital Management System built around a multi-hospital model. Each hospital operates within its own data boundary. Users are assigned roles and the application provides dashboards and workflows according to those roles.

The project has two separately managed applications:

1. **Backend API** — Node.js (ES modules), Express 5 and MongoDB/Mongoose, served on port `5000`.
2. **Frontend** — Vanilla JavaScript ES modules, HTML and CSS, built with Vite 7, served on port `5173`.

The frontend communicates with the backend through the `/api/v1` API prefix. Authentication uses short-lived JWT access tokens and long-lived refresh-session cookies. Hospital-owned records are scoped to the authenticated user's hospital; the backend enforces this boundary on every request — the frontend cannot change another hospital's data scope.

> **Important:** This repository is an application project, not a hosted service. You must configure your own database, environment variables, hosting and production security before real-world use. Do not use it with real patient data until it has undergone appropriate clinical, privacy, security and regulatory review.

## Main features

- Authentication and role-based dashboards (nine roles, nine dashboards).
- Hospital and hospital administrator management (Super Admin scope).
- Patient registration, search and patient records.
- Department management.
- Doctor and staff management.
- Doctor schedules and appointment booking.
- Waiting queue and OPD consultation workflow.
- Encounter documentation and medical records.
- Prescriptions.
- Laboratory test and sample workflows — result entry, verification and release.
- Pharmacy — medicine stock, batches, dispensing.
- Billing, invoices and payment recording.
- Patient portal — appointments, medical records, prescriptions, released laboratory reports, billing and profile.
- Platform-level and hospital/accountant analytics.

Feature availability depends on the signed-in role and the permissions enforced by the backend.

## User roles and permissions

MEDCORE HMS has nine application roles. The descriptions below explain the intended day-to-day use; the backend remains the authority for access permissions.

| Role | What the role is for |
|---|---|
| **SUPER_ADMIN** | Platform operator. Manages hospitals, hospital administrators, platform users and platform-level financial/operational views. Not assigned to any single hospital. |
| **HOSPITAL_ADMIN** | Manages one hospital's profile, departments, doctors, staff, schedules, appointments, patients, laboratory, pharmacy and billing operations. |
| **DOCTOR** | Reviews appointments and patient information, conducts consultations, records encounters, creates prescriptions and reviews laboratory information available to the doctor. |
| **NURSE** | Supports patient care, appointments, encounters and relevant laboratory workflows within the assigned hospital. |
| **RECEPTIONIST** | Registers and searches patients, books and manages appointments, manages the waiting queue and supports billing workflows allowed by the system. |
| **LAB_TECHNICIAN** | Handles laboratory work — sample workflow, result entry and laboratory status actions allowed by the system. |
| **PHARMACIST** | Handles pharmacy operations, prescriptions, medicine stock and dispensing workflows allowed by the system. |
| **ACCOUNTANT** | Handles billing and payment work and views hospital financial analytics. |
| **PATIENT** | Uses the patient portal to view their own appointments, medical records, prescriptions, released laboratory reports, bills/invoices and profile. |

### Important access rules

- A user may only access functions permitted for their role.
- Hospital users must remain within their assigned hospital; the backend enforces this on every request.
- A patient account may only access records linked to that patient.
- The Super Admin has platform-level access and is not bound to a single hospital.
- Hiding a menu item in the frontend is **not** a security control; the backend must enforce authorization.

## Technology stack

### Frontend

- HTML5, CSS3
- Vanilla JavaScript with ES modules
- Vite 7 (`viteConfig.js` — custom config file, **not** `vite.config.js`)
- Fetch API

### Backend

- Node.js 22+ (ES modules, `"type": "module"`)
- Express 5
- MongoDB + Mongoose 9
- JWT authentication (`jsonwebtoken`)
- bcryptjs password hashing
- Helmet, CORS, cookie-parser
- Morgan-based request logging

### Development and quality tools

- npm (lockfile: `package-lock.json`)
- Nodemon (backend hot-reload)
- ESLint + Prettier (backend)
- Node.js built-in test runner
- Playwright (end-to-end tests — `client/tests/e2e/`)

## Project structure

```text
MedCore-HMS/
├── client/
│   ├── public/                 # Static public assets
│   ├── src/
│   │   ├── app/                # Application layout, routing and guards
│   │   ├── components/         # Shared UI components
│   │   ├── config/             # API, app and role configuration
│   │   ├── core/               # API client, authentication and utilities
│   │   ├── modules/            # Feature modules (one folder per domain)
│   │   ├── pages/              # Dashboard, auth and public pages
│   │   └── styles/             # CSS styles
│   ├── tests/
│   │   └── e2e/                # Playwright end-to-end tests
│   ├── .env.example            # Frontend environment template
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── viteConfig.js           # Vite configuration (port 5173)
│
├── server/
│   ├── src/
│   │   ├── config/             # Database and environment configuration
│   │   ├── middleware/         # Authentication, authorization and security
│   │   ├── modules/            # API modules and business logic
│   │   ├── scripts/            # Bootstrap and data-setup scripts
│   │   ├── utils/              # Shared backend utilities
│   │   ├── app.js              # Express application and API route registration
│   │   └── server.js           # Server startup and graceful shutdown
│   ├── .env.example            # Backend environment template
│   ├── eslint.config.js
│   ├── package.json
│   └── package-lock.json
│
├── .gitignore
└── README.md
```

## Requirements

Install these before starting:

1. **Node.js 22 LTS or a newer LTS release** — required by Vite 7 and the ES-module codebase.
2. **npm** — included with Node.js.
3. **MongoDB Atlas account** or a MongoDB replica-set deployment reachable by the backend. Atlas is recommended for a beginner setup.
4. **Git** — only needed if you clone the repository using Git.
5. **VS Code** or another editor.

Verify your installations:

```bash
node --version    # should print v22.x.x or newer
npm --version
git --version
```

## Installation and local setup

These instructions are for Windows, macOS and Linux. Run all commands from a terminal opened at the project root unless stated otherwise.

### 1. Download the project

**Option A — Git clone**

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd YOUR_PROJECT_FOLDER_NAME
```

Replace the example URL and folder name with your actual GitHub repository details.

**Option B — Download ZIP**

On GitHub, select **Code → Download ZIP**, extract the ZIP, and open the extracted folder in VS Code.

### 2. Configure MongoDB

Using MongoDB Atlas:

1. Create a free Atlas account and a cluster (the free M0 tier is enough for development).
2. Create a database user with a strong password.
3. Under **Network Access**, add your current IP address. For production, use a restricted allowlist — do not open access to everyone (0.0.0.0/0).
4. Click **Connect → Drivers** to copy the connection string.
5. Replace `<username>`, `<password>` and `<dbname>` in the string. Use `medcore_hms` as the database name (or any name you choose).
6. Keep the connection string private — never commit it to Git.

### 3. Install backend dependencies

```bash
cd server
npm ci
```

`npm ci` installs the exact dependency versions recorded in `package-lock.json`. Run this from the `server` folder.

### 4. Create the backend environment file

From inside the `server` folder:

**Windows PowerShell**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux**
```bash
cp .env.example .env
```

Open `server/.env` and fill in the values. See [Environment variables](#environment-variables) below.

### 5. Install frontend dependencies

Open a second terminal and navigate to the `client` folder:

```bash
cd client
npm ci
```

### 6. Create the frontend environment file

From inside the `client` folder:

**Windows PowerShell**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux**
```bash
cp .env.example .env
```

The default value in `.env.example` is already correct for local development:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

Leave this as-is unless your backend runs on a different port. The variable **must** end with `/api/v1`.

## Environment variables

### Backend — `server/.env`

| Variable | Required | Description |
|---|:---:|---|
| `PORT` | No | Backend port. Defaults to `5000`. |
| `NODE_ENV` | No | Use `development` locally and `production` when deployed. |
| `MONGODB_URI` | **Yes** | MongoDB connection string (Atlas or replica-set). |
| `JWT_ACCESS_SECRET` | **Yes** | Access-token signing secret — unique random value, minimum 32 characters. |
| `JWT_REFRESH_SECRET` | **Yes** | Refresh-token signing secret — a **different** unique random value, minimum 32 characters. |
| `JWT_ACCESS_EXPIRES_IN` | No | Access-token lifetime. Example: `15m`. |
| `JWT_REFRESH_EXPIRES_IN` | No | Refresh-token lifetime. Example: `7d`. |
| `CORS_ORIGINS` | Recommended | Comma-separated frontend origins allowed to call the API. |
| `TRUST_PROXY` | Deployment | Set to `1` only when running behind a single trusted reverse proxy. |
| `API_RATE_LIMIT_MAX` | No | General API rate limit per IP per minute. Example: `1000`. |
| `BOOTSTRAP_ADMIN_NAME` | For initial setup | Name for the first Super Admin account. |
| `BOOTSTRAP_ADMIN_EMAIL` | For initial setup | Email for the first Super Admin account. |
| `BOOTSTRAP_ADMIN_PASSWORD` | For initial setup | Password for the first Super Admin (8–72 characters). |

Generate unique secrets with Node.js (run once per secret):

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Run it **twice** to create two different secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.

### Frontend — `client/.env`

| Variable | Required | Description |
|---|:---:|---|
| `VITE_API_URL` | **Yes** | Backend API base URL, including `/api/v1`. |

Vite only exposes variables prefixed with `VITE_` to browser code. **Never put database passwords, JWT secrets or any server credential in frontend environment variables** — they will be visible in the built JavaScript bundle.

## Create the first Super Admin

The application includes a one-time bootstrap script that creates the initial platform Super Admin.

1. Set `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in `server/.env`.
   - The password must be between 8 and 72 characters.
2. Confirm that `MONGODB_URI` points to the intended database.
3. From the `server` folder, run:

```bash
npm run bootstrap:super-admin
```

4. The script prints the created account name and email. After it succeeds you can clear the bootstrap variables from your `.env` if they are no longer needed.
5. Sign in through the application login page using the email and password you configured.

> The script refuses to create a second Super Admin if one already exists. Do not run it against a production database with existing data unless you intend to create the initial account.

### Creating hospitals and other users

- Sign in as the Super Admin to create hospitals and assign Hospital Admin accounts.
- The Hospital Admin manages departments, doctors, staff, schedules and other hospital operations.
- Staff users are created through the hospital administration workflow.
- Patient accounts are linked to patient records through the patient registration and account workflow.
- Do not manually insert users directly into MongoDB unless you understand the required fields, bcrypt password hashing and hospital relationships.

No default production login credentials are provided or committed. Create your own initial administrator securely using the bootstrap script.

## Run the application

Start the backend and frontend in **two separate terminals**.

### Terminal 1 — Backend

```bash
cd server
npm run dev
```

The API starts on:

```
http://localhost:5000
```

### Terminal 2 — Frontend

```bash
cd client
npm run dev
```

Vite starts on:

```
http://localhost:5173
```

Open `http://localhost:5173` in your browser. Keep both terminals running while using the local application.

## How to use the system

### First-time platform setup

1. Configure the backend environment and start MongoDB.
2. Start the backend and confirm the health endpoint responds (`http://localhost:5000/api/v1/health`).
3. Create the initial Super Admin using the bootstrap script.
4. Start the frontend and sign in as Super Admin.
5. Create the hospital(s) that will use the system.
6. Create or assign a Hospital Admin for each hospital.
7. The Hospital Admin configures departments, doctors, staff and doctor schedules.
8. Staff members sign in with their assigned accounts and use the dashboard for their role.
9. Register patients and use the appointment, consultation, laboratory, pharmacy and billing workflows.

### Typical hospital workflow

1. **Hospital setup:** Hospital Admin configures the hospital, departments, doctors, staff and doctor schedules.
2. **Patient registration:** Receptionist or an authorised user registers or searches for a patient.
3. **Appointment:** Receptionist or an authorised patient books an appointment with an available doctor.
4. **OPD:** The patient is checked in; the doctor reviews the patient and records the consultation/encounter.
5. **Prescription:** The doctor creates and signs a prescription when required.
6. **Laboratory:** An authorised user orders a test; the lab team handles the sample and result workflow. Results are released to the patient portal according to the release workflow.
7. **Pharmacy:** The pharmacist handles prescription dispensing and stock operations.
8. **Billing:** The authorised billing/accounting user creates or manages invoices and records payments.
9. **Patient portal:** The patient signs in to view their own appointments, records, prescriptions, released laboratory reports and billing information.

Actual status transitions and available actions are enforced by the backend based on the user's role.

## API and health check

The backend API prefix is `/api/v1`.

When the backend is running locally, check:

```
http://localhost:5000/api/v1/health
```

A successful `200` JSON response confirms the Express process is running. It does not prove that every workflow or external service (such as MongoDB) is fully healthy.

API route prefixes registered in `server/src/app.js`:

| Prefix | Module |
|---|---|
| `/api/v1/auth` | Authentication |
| `/api/v1/hospitals` | Hospital management |
| `/api/v1/patients` | Patient management |
| `/api/v1/users` | User management |
| `/api/v1/departments` | Departments |
| `/api/v1/staff` | Staff |
| `/api/v1/doctors` | Doctors and schedules |
| `/api/v1/appointments` | Appointments |
| `/api/v1/encounters` | Encounters |
| `/api/v1/medical-records` | Medical records |
| `/api/v1/prescriptions` | Prescriptions |
| `/api/v1/laboratory` | Laboratory |
| `/api/v1/pharmacy` | Pharmacy |
| `/api/v1/billing` | Billing |
| `/api/v1/analytics` | Analytics |
| `/api/v1/public` | Public (unauthenticated) |

## Build the frontend

From the `client` folder:

```bash
npm run build
```

Vite reads `viteConfig.js` (note: the config file is `viteConfig.js`, **not** the conventional `vite.config.js`) and writes the production bundle to:

```
client/dist/
```

To preview the production build locally:

```bash
npm run preview
```

The production hosting service must serve the files from `client/dist/` and must route all frontend page requests back to `index.html` (SPA routing).

> **Before building for production**, set `VITE_API_URL` in `client/.env` to the production HTTPS backend URL including `/api/v1`.

## Production deployment checklist

Before deploying:

- [ ] Use a production MongoDB deployment with backups enabled.
- [ ] Verify a restore procedure in a separate staging database before going live.
- [ ] Use a dedicated database name — never a test or development database.
- [ ] Set `NODE_ENV=production`.
- [ ] Generate new, unique `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values (at least 32 characters each).
- [ ] Use a strong Super Admin password and clear bootstrap credentials from the environment after setup.
- [ ] Set `CORS_ORIGINS` to the exact HTTPS frontend origin(s); remove all localhost entries.
- [ ] Set `VITE_API_URL` to the production HTTPS API URL including `/api/v1` before building the frontend.
- [ ] Serve both applications over HTTPS.
- [ ] Set `TRUST_PROXY=1` **only** if the backend is behind a single trusted reverse proxy (e.g. Nginx, cloud load balancer).
- [ ] Restrict MongoDB network access to only the backend server IP(s) and use a least-privilege database user.
- [ ] Confirm that refresh-session cookies are set with `Secure` and `SameSite` attributes over the production HTTPS domain.
- [ ] Run authentication, role-access and cross-hospital isolation checks against a staging environment.
- [ ] Run end-to-end workflows for OPD, laboratory, pharmacy and billing.
- [ ] Verify health checks, structured logs, error handling and backup/restore.
- [ ] Do not publish `.env` files, real credentials, patient data, database dumps or test accounts.

**This README is setup and development guidance. It is not a statement that production deployment has been completed or independently certified.** Complete the security and deployment review for your specific hosting environment before using real hospital or patient data.

## Security notes

- Keep `server/.env` out of Git at all times. The root `.gitignore` and `server/.gitignore` already exclude it.
- Keep only placeholder values in `.env.example` files — never real URIs, passwords or secrets.
- **Never** add secrets to `client/.env`; Vite variables are embedded in the built JavaScript bundle and are visible to anyone who downloads the frontend.
- Use HTTPS in production.
- Restrict database network access.
- Use unique, strong secrets and rotate any credential that may have been exposed.
- Do not use real patient information in development or test environments.
- Back up the database regularly and periodically test the restore procedure.
- Review applicable healthcare privacy, security and regulatory requirements before real-world deployment.

## Troubleshooting

### `Missing required environment variables`

Check that `server/.env` exists and contains `MONGODB_URI`, `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. Each JWT secret must be at least 32 characters.

### MongoDB connection error

- Confirm the connection string format and that username/password are correct.
- Check Atlas Network Access: your current IP must be in the allowlist.
- If the password contains special characters (e.g. `@`, `/`, `:`), URL-encode them in the connection string.
- Confirm the cluster is running (Atlas free tier clusters do not auto-pause, but check the console).

### Frontend cannot reach the API

- Confirm the backend is running and the health endpoint returns `200`.
- Check `VITE_API_URL` in `client/.env` — it must end with `/api/v1`.
- Confirm the frontend origin is in the backend `CORS_ORIGINS` list.
- Restart the Vite development server after editing `client/.env` (Vite reads env files at startup).

### `npm ci` fails

- Confirm you are running the command from the correct folder (`server/` or `client/`).
- Do not delete `package-lock.json` — it is required for a clean install.
- Confirm Node.js 22 or newer is installed (`node --version`).
- On Windows, close any editors or tools that may have locked files inside `node_modules/`, then retry.

### Vite build fails — cannot resolve `viteConfig.js`

All frontend npm scripts already reference `--config viteConfig.js`. Do not rename or move this file.

### Login or session problems

- Check the backend terminal for error messages.
- Open the browser developer console (F12) and check the Network tab for failed API responses.
- For production, confirm HTTPS is in use and that cookie attributes (`Secure`, `SameSite`) are correct for your domain.

## Development commands

### Backend (`server/`)

| Command | Purpose |
|---|---|
| `npm ci` | Install locked backend dependencies. |
| `npm run dev` | Start backend in development mode with Nodemon (hot-reload). |
| `npm start` | Start backend in production mode. |
| `npm test` | Run the Node.js built-in test runner (looks for test files in `tests/`). |
| `npm run test:unit` | Run unit tests in `tests/unit/`. |
| `npm run test:integration` | Run integration tests in `tests/integration/`. |
| `npm run lint` | Run ESLint against `src/` and `tests/`. |
| `npm run lint:fix` | Run ESLint with auto-fix. |
| `npm run format` | Format source files with Prettier. |
| `npm run format:check` | Check Prettier formatting without writing changes. |
| `npm run bootstrap:super-admin` | Create the initial Super Admin (run once). |
| `npm run seed:hospitals` | Seed sample hospital data (development only). |
| `npm run seed:lab-tests` | Seed sample laboratory test catalogue (development only). |

### Frontend (`client/`)

| Command | Purpose |
|---|---|
| `npm ci` | Install locked frontend dependencies. |
| `npm run dev` | Start the Vite development server on port `5173`. |
| `npm run build` | Build the production frontend into `client/dist/`. |
| `npm run preview` | Preview the production build locally. |
| `npm run test:e2e` | Run Playwright end-to-end tests (headless). |
| `npm run test:e2e:headed` | Run Playwright end-to-end tests in headed mode. |

---

<div align="center">

**MEDCORE HMS** · Built with Node.js, Express 5, MongoDB and Vanilla JavaScript

</div>
