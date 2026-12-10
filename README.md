# Job Application Tracker

A full-stack job search ledger built to track applications across pipeline stages, flag overdue follow-ups automatically, maintain an auditable history of status transitions, and measure conversion performance by application channel.

---

## Features

- **Pipeline Management:** Log and filter job applications by stage (`Applied`, `OA`, `Interview`, `Offer`, `Rejected`) and source (`Referral`, `Campus`, `Job Portal`, `Other`), with inline status updates and per-role notes.
- **Automated Follow-Up Reminders:** Surfaces stale applications requiring action—flagged when idle for **> 7 days** in `Applied` or **> 3 days** in `OA` / `Interview`. Updating a role's status automatically resets its idle window.
- **Transactional Audit Trail:** Every status change updates the primary `applications` record and inserts an immutable transition event into `status_history` inside an atomic SQLite transaction.
- **Conversion & Speed Insights:** Computes pipeline counts by stage, response rate percentage by source channel, and average days to first response from application date.

---

## Architecture & Tech Stack

The project follows a decoupled 3-layer backend architecture (`routes` → `services` → `db`) paired with a strongly typed React single-page client:

| Layer | Technologies | Responsibilities |
| :--- | :--- | :--- |
| **Frontend (`client/`)** | React 19, TypeScript, Vite, CSS | Overview dashboard, filterable application ledger, inline note editor, and conversion analytics |
| **API & Validation (`server/src/routes`)** | Node.js, Express, TypeScript, Zod | REST endpoints, request schema validation at the route boundary, centralized error handling |
| **Business Logic (`server/src/services`)** | TypeScript | Atomic status transitions, overdue reminder rules, and analytical aggregations |
| **Persistence (`server/src/db`)** | SQLite (`better-sqlite3`) | Relational storage for `applications` and `status_history` |

### Database Schema

- **`applications`**: Stores `id`, `company`, `role`, `source`, `status`, `applied_on`, `last_status_change`, and `notes`.
- **`status_history`**: Records `id`, `application_id`, `from_status`, `to_status`, and `changed_at` for every stage transition.

---

## Project Structure

```text
job-application-tracker/
├── client/                  # React + TypeScript frontend (Vite)
│   └── src/
│       ├── api.ts           # Typed fetch wrapper for backend endpoints
│       ├── types.ts         # Shared frontend domain contracts
│       ├── App.tsx          # Overview, Applications, and Insights views
│       ├── App.css          # Editorial component & layout styles
│       └── index.css        # Base CSS reset
├── server/                  # Node.js + Express + SQLite backend
│   └── src/
│       ├── db/              # SQLite connection and schema initialization
│       ├── routes/          # Express routers and Zod request validation
│       ├── services/        # Transactional business logic & SQL queries
│       ├── types.ts         # Backend domain types
│       └── index.ts         # Express app entry point & error middleware
└── .gitignore
```

---

## Getting Started

### Prerequisites

- **Node.js** v18+ and **npm**

### 1. Clone the Repository

```bash
git clone [https://github.com/](https://github.com/)<your-username>/<your-repo-name>.git
cd <your-repo-name>
```

### 2. Start the Backend Server (`localhost:4000`)

```bash
cd server
npm install
npm run dev
```

The API server starts on `http://localhost:4000` and automatically initializes the local SQLite database on first run.

### 3. Start the Frontend Client (`localhost:5173`)

Open a second terminal at the repository root:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/applications` | List applications (supports `?status=` and `?source=` query filters) |
| `POST` | `/api/applications` | Create a new application (validated with Zod) |
| `PATCH` | `/api/applications/:id` | Update status and/or notes (writes to `status_history` atomically on status change) |
| `GET` | `/api/applications/reminders` | Return overdue applications exceeding stage idle thresholds |
| `GET` | `/api/applications/insights` | Return counts by status, response rate by source, and average days to first response |

---

## Engineering Highlights

- **Data Integrity via Atomic Transactions:** Status updates wrap the `UPDATE applications` and `INSERT INTO status_history` statements inside `db.transaction(...)` so audit logs can never drift out of sync with current application state.
- **Boundary Validation:** Incoming payloads are validated with Zod schemas before reaching the service layer, preventing malformed dates or invalid enum transitions from entering SQLite.
- **End-to-End Type Safety:** Strict TypeScript interfaces mirror the database and API contracts across both `server/` and `client/`.
