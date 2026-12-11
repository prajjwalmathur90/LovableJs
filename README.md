# ⚡ LovableJS — AI App Builder

A full-stack, durable **AI-powered application builder** inspired by Lovable. Describe an application in natural language and a multi-agent **Temporal.io** pipeline plans, designs, builds, and reviews a working React + Tailwind CSS application inside an isolated **E2B** cloud sandbox, bundling a live browser preview and interactive source-code workspace.

Built with **React 19, Vite, TypeScript, and Tailwind CSS v4** on the client, and **Node.js, Express 5, TypeScript, Prisma, PostgreSQL, LangChain, Temporal.io, and E2B** on the backend.

---

## 📋 Table of Contents

- [🚀 Quick Start & Installation](#-quick-start--installation)
  - [Prerequisites](#prerequisites)
  - [1. Clone the Repository](#1-clone-the-repository)
  - [2. Configure Environment Variables](#2-configure-environment-variables)
  - [3. Start Infrastructure Dependencies](#3-start-infrastructure-dependencies)
  - [4. Install Dependencies and Prepare the Database](#4-install-dependencies-and-prepare-the-database)
  - [5. Run the Client, API, and Temporal Worker](#5-run-the-client-api-and-temporal-worker)
- [🏛️ Architecture Overview](#️-architecture-overview)
  - [System Context](#system-context)
  - [Request and Background-Workflow Lifecycle](#request-and-background-workflow-lifecycle)
  - [Application Layers](#application-layers)
  - [Database Schema](#database-schema)
- [✨ Standout Features](#-standout-features)
  - [1. Durable Multi-Agent Pipeline with Temporal](#1-durable-multi-agent-pipeline-with-temporal)
  - [2. Iterative Reviewer-to-Builder Fix Loop](#2-iterative-reviewer-to-builder-fix-loop)
  - [3. Isolated Cloud Sandboxes with E2B](#3-isolated-cloud-sandboxes-with-e2b)
  - [4. Provider-Independent LLM Layer](#4-provider-independent-llm-layer)
  - [5. Workspace UI, Live Preview, and Code Explorer](#5-workspace-ui-live-preview-and-code-explorer)
  - [6. Validation and Consistent API Errors](#6-validation-and-consistent-api-errors)
- [📡 API Reference](#-api-reference)
- [🛠️ NPM Scripts](#️-npm-scripts)
- [📂 Project Directory Structure](#-project-directory-structure)
- [🔐 Security and Deployment Notes](#-security-and-deployment-notes)
- [📄 License](#-license)

---

## 🚀 Quick Start & Installation

### Prerequisites

Install and configure the following before running the project locally:

- **[Node.js](https://nodejs.org/)**: Node.js 22+ is recommended.
- **[npm](https://www.npmjs.com/)**: Uses npm workspaces (`client` and `server`).
- **[Docker](https://www.docker.com/)** and the Docker Compose plugin: Runs PostgreSQL, Temporal Server, and Temporal Web UI locally.
- **LLM API Key**: Either a **Gemini** (`GEMINI_API_KEY`) or **OpenAI** (`OPENAI_API_KEY`) key.
- **[E2B API Key](https://e2b.dev/)**: Required (`E2B_API_KEY`) to provision and run cloud sandboxes.

### 1. Clone the Repository

```bash
git clone https://github.com/prajjwalmathur90/LovableJs.git
cd LovableJs
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root and fill in your credentials:

```env
# ==========================================
# PostgreSQL Database Configuration
# ==========================================
POSTGRES_USER=vibe
POSTGRES_PASSWORD=vibe
POSTGRES_DB=lovablejs
POSTGRES_PORT=5432
DATABASE_URL=postgresql://vibe:vibe@localhost:5432/lovablejs

# ==========================================
# Temporal Server & Web UI Configuration
# ==========================================
TEMPORAL_POSTGRES_USER=temporal
TEMPORAL_POSTGRES_PASSWORD=temporal
TEMPORAL_DBNAME=temporal
TEMPORAL_VISIBILITY_DBNAME=temporal_visibility
TEMPORAL_PORT=7233
TEMPORAL_UI_PORT=8233
TEMPORAL_CORS_ORIGINS=http://localhost:8233,http://127.0.0.1:8233

# ==========================================
# Temporal Client & Worker Configuration
# ==========================================
TEMPORAL_ADDRESS=localhost:7233
TEMPORAL_NAMESPACE=default
TEMPORAL_TASK_QUEUE=lovablejs-task-queue

# ==========================================
# LLM Provider & Model Config
# ==========================================
GEMINI_API_KEY=
GEMINI_BUILDER_MODEL=gemini-3.8-flash
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_PLANNING_MODEL=gemini-3.8-flash
GEMINI_REASONING_MODEL=gemini-3.8-flash
GEMINI_REASONING_EFFORT=medium

OPENAI_API_KEY=

# ==========================================
# E2B Sandbox Configuration
# ==========================================
E2B_API_KEY=
```

**Important:** Keep `.env` out of version control. The `server/.env` file can also override `API_PORT`, `DATABASE_URL`, and `TEMPORAL_*` settings when running server commands directly.

### 3. Start Infrastructure Dependencies

The root `docker-compose.yml` starts PostgreSQL, Temporal Server, and Temporal Web UI. It does **not** start the Express API, Temporal Worker, or Vite client.

```bash
npm run docker:up
```

Verify that the containers are healthy:

```bash
docker compose ps
```

Local services and ports:

| Service | Local address | Purpose |
| :--- | :--- | :--- |
| Client (Vite) | `http://localhost:5173` | React + Tailwind frontend (proxies `/api` to `:5000`) |
| API (Express 5) | `http://localhost:5000` | REST API and preview HTML endpoint |
| PostgreSQL 16 | `localhost:5432` | Application persistence (`lovablejs`) and Temporal DB |
| Temporal Server | `localhost:7233` | Durable workflow orchestration endpoint |
| Temporal Web UI | `http://localhost:8233` | Inspect workflow executions and activity history |

> **Port conflict:** If PostgreSQL is already running locally on port `5432`, stop the conflicting service or update `POSTGRES_PORT` and `DATABASE_URL` in `.env`.

### 4. Install Dependencies and Prepare the Database

Install dependencies across all workspaces (`server` and `client`):

```bash
npm install
```

Apply Prisma migrations and generate the Prisma client inside `server/`:

```bash
cd server
npx prisma migrate dev --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
cd ..
```

Optional: open Prisma Studio to inspect projects, messages, and fragments:

```bash
npm run db:studio
```

### 5. Run the Client, API, and Temporal Worker

Start the Express API, Temporal Worker, and Vite client together in one command from the repository root:

```bash
npm run dev
```

Or run them in separate terminals:

```bash
# Terminal 1 — Express API
npm run dev:server

# Terminal 2 — Temporal Worker
npm run dev:worker

# Terminal 3 — Vite Frontend
npm run dev:client
```

Verify that the API is healthy:

```bash
curl http://localhost:5000/api/health
```

Expected response shape:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "uptime": 12.34,
    "timestamp": "<ISO-8601 timestamp>"
  },
  "message": "Server is healthy"
}
```

Open `http://localhost:5173` in your browser to start building apps.

---

## 🏛️ Architecture Overview

### System Context

The Express API handles synchronous CRUD requests, live preview serving, and non-blocking workflow dispatch, while the Temporal Worker executes multi-agent AI planning, design, building, and reviewing inside E2B sandboxes.

```mermaid
flowchart TD
    Browser["Browser (React + Vite :5173)"]

    subgraph Backend["Express 5 + TypeScript Backend (:5000)"]
        API["Express REST API (/api)"]
        Validate["Zod DTO & ID Validation"]
        Prisma["Prisma Client"]
        DB[("PostgreSQL :5432")]
        TemporalClient["Temporal Client"]
        Worker["Temporal Worker"]
        Planner["Planner Agent"]
        Designer["Designer Agent"]
        Builder["Builder Agent"]
        Reviewer["Reviewer Agent"]
    end

    TemporalServer["Temporal Server :7233"]
    TemporalUI["Temporal Web UI :8233"]
    LLM["Gemini / OpenAI API"]
    E2B["E2B Cloud Sandbox (/home/user/app)"]

    Browser --> API
    API --> Validate
    Validate --> Prisma --> DB
    API --> TemporalClient --> TemporalServer
    API -->|"GET /api/preview/:projectId"| E2B
    Worker <--> TemporalServer
    Worker --> Planner --> LLM
    Worker --> Designer --> LLM
    Worker --> Builder --> LLM
    Worker --> Reviewer --> LLM
    Builder <-->|"write / read / terminal / compilePreview"| E2B
    Reviewer -->|"readFiles"| E2B
    TemporalUI --> TemporalServer
```

### Request and Background-Workflow Lifecycle

When a user submits a prompt from the dashboard or sends a follow-up message in the workspace:

1. Express validates the payload via Zod (`createProjectSchema` / `createMessageSchema`) and persists the `Project` and/or `USER` `Message` in PostgreSQL.
2. `createProjectService` derives a concise project title using `resolveProjectTitle` (LLM title prompt with deterministic fallback).
3. `startCodeAgentWorkflow` dispatches `codeAgentWorkflow` to Temporal without blocking the HTTP response, returning `201` immediately so the client navigates straight to `/projects/:projectId`.
4. The frontend polls `/api/projects/:projectId/messages` while a workflow is active and stops polling once a terminal non-plan `ASSISTANT` message (`RESULT` or `ERROR`) is persisted.
5. Inside `codeAgentWorkflow`, the Temporal Worker runs:
   - `createSandbox`: provisions or reconnects the project's E2B sandbox (`e2bSandboxId`), creates `/home/user/app`, uploads `.lovable-complie.mjs`, and installs `react`, `react-dom`, `esbuild`, and `lucide-react`.
   - `loadMessages`: loads recent conversation history from PostgreSQL.
   - `runPlannerActivity`: produces a structured JSON plan (`kind: "plan"`) persisted to the conversation so the UI renders a live checklist.
   - `runDesignerActivity`: creates a UI/UX & architecture specification from the prompt and design-phase steps.
   - `runBuilderActivity`: writes React + Tailwind files in E2B and verifies bundling via `compilePreview`.
   - Up to **3 review rounds** (`runReviewerActivity` → `extractMustFixSection` → `runBuilderActivity` fix pass if `MUST FIX` items exist).
   - `generateTitle` & `generateResponse` → `saveResult`: stores the final assistant summary, generated `files` collection, fragment `title`, and `sandboxUrl` (`/api/preview/:projectId`).
6. Requesting `GET /api/preview/:projectId` executes `node .lovable-complie.mjs` inside the project's E2B sandbox and returns self-contained HTML for the sandboxed `<iframe>`.

### Application Layers

```text
HTTP Request
    │
    ▼
Express Routers ──► Zod Middleware (validateBody / validateId)
    │
    ▼
Controllers
    │
    ▼
Services ──► Temporal Client (non-blocking workflow start)
    │
    ▼
Repositories
    │
    ▼
Prisma Client ──► PostgreSQL

Temporal Server ──► Temporal Worker ──► Activities (withHeartbeat)
                                      ├── E2B Sandbox Lifecycle & Files
                                      ├── Planner / Designer / Builder / Reviewer Agents
                                      └── Title, Summary & Result Persistence
```

- **Client (`client/src/`)**: React 19 + TanStack Query UI with centralized API adapter (`lib/api.ts`), theme context, resizable split panels, PrismJS code viewer, and isolated preview iframe.
- **Routers (`server/src/routes/`)**: Mount `/health`, `/preview/:projectId`, `/projects`, and `/messages`.
- **Middleware (`server/src/middleware/`)**: Request validation (`validateBody`, `validateId`), 404 handler, and centralized `ApiError` error formatter.
- **Services (`server/src/services/`)**: Orchestrate project creation, title generation, message creation, preview compilation, and Temporal dispatch.
- **Repositories (`server/src/repositories/`)**: Encapsulate Prisma queries for `Project`, `Message`, and `Fragment`.
- **Agents & Temporal (`server/src/agents/`, `server/src/temporal/`)**: LangChain ReAct agents, shared streaming/recursion recovery, heartbeating activities, and durable workflow execution.

### Database Schema

The Prisma schema (`server/prisma/schema.prisma`) defines three relational models and two enums:

```mermaid
erDiagram
    Project ||--o{ Message : contains
    Message ||--o{ Fragment : produces

    Project {
        string id PK
        string name
        string userId
        string e2bSandboxId
        datetime createdAt
        datetime updatedAt
    }
    Message {
        string id PK
        string content
        MessageRole role
        MessageType type
        string projectId FK
        datetime createdAt
        datetime updatedAt
    }
    Fragment {
        string id PK
        string messageId FK
        string title
        string sandboxUrl
        json files
        datetime createdAt
        datetime updatedAt
    }
```

---

## ✨ Standout Features

### 1. Durable Multi-Agent Pipeline with Temporal

Each project build runs as a durable Temporal workflow (`codeAgentWorkflow`) with four specialized LangChain agents:

- **Planner** (`todoListMiddleware`) — breaks prompts into `design`, `build`, and `review` steps and streams live plan updates to PostgreSQL via `savePlanMessage`.
- **Designer** — extracts design-phase steps and generates a cohesive visual & component specification.
- **Builder** — equipped with `terminal`, `readFiles`, `createOrUpdateFiles`, and `compilePreview` tools, incremental stream recovery (`onState`), and disk-tree synchronization (`readSandboxTree`).
- **Reviewer** — inspects generated files via `readFiles` and outputs structured `MUST FIX` and `NICE TO HAVE` sections.

All agent activities run inside `withHeartbeat` (`5s` interval) and respect Temporal `cancellationSignal()`.

### 2. Iterative Reviewer-to-Builder Fix Loop

After the initial build completes, `codeAgentWorkflow` runs up to **3 review-and-fix rounds**:

1. `runReviewerActivity` evaluates the built files against the user prompt and quality bar.
2. `extractMustFixSection(state.review)` parses `MUST FIX:` items (exiting early when `MUST FIX: none`).
3. If blocking issues remain, `runBuilderActivity` receives only the `MUST FIX` list as its targeted fix task and re-verifies with `compilePreview`.

### 3. Isolated Cloud Sandboxes with E2B

Generated code never executes on the host OS:

- `provisionProjectSandbox` creates an E2B sandbox, persists `Project.e2bSandboxId`, and ensures readiness via `ensureSandboxReady`.
- `bootstrapSandbox` initializes `/home/user/app`, uploads `server/scripts/sandbox-compile-preview.mjs`, and installs `react`, `react-dom`, `esbuild`, and `lucide-react`.
- `toSandboxAbsolute` sanitizes paths and enforces POSIX containment inside `/home/user/app`.
- `compileSandbox` executes the in-sandbox esbuild script and returns self-contained HTML with Tailwind CDN and bundled JS/CSS.

### 4. Provider-Independent LLM Layer

`getChatModel` in `server/src/lib/model.ts` selects the configured provider automatically (`OPENAI_API_KEY` takes priority over `GEMINI_API_KEY`) and configures reasoning settings per model family (`reasoningEffort` for Gemini 2.5/3 models, `reasoning.effort` for OpenAI `o1`/`o3`/`o4` models).

### 5. Workspace UI, Live Preview, and Code Explorer

The React client provides:

- **Dashboard (`/`)**: Minimalist prompt composer with auto-resize (`3–8` rows), `Cmd/Ctrl + Enter` submit, 8 starter templates, and live database-backed Recent Projects.
- **Resizable Workspace (`/projects/:projectId`)**: `react-resizable-panels` split layout on desktop (`38% / 62%`) and full-height `Chat` / `Demo` / `Code` tabs on mobile.
- **Chat & Plan UI**: Structured plan checklist (`PlanList`), live `Agent · details` status, hover timestamps, smart scroll-lock with `"Scroll to latest"`, and clickable fragment result cards.
- **Preview & Code Tabs**: Refresh/copy/open-external toolbar, restricted `<iframe>` sandbox, recursive collapsible file tree, collapsed path breadcrumbs, copy-to-clipboard, and XSS-safe `Prism.tokenize` syntax highlighting.

### 6. Validation and Consistent API Errors

- `validateBody` and `validateId` middlewares validate request params and JSON bodies with Zod schemas.
- `routeNotFound` and `errorHandler` normalize all errors into `{ success: false, message, details? }` using `ApiError` helpers (`badRequest`, `notFound`, `conflict`, etc.).

---

## 📡 API Reference

The Express API is mounted under `/api` on `http://localhost:5000` by default (`API_PORT`).

### Health Check

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns server status, uptime, and ISO timestamp |

### Projects (`/api/projects`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/projects` | List projects ordered by `createdAt` descending |
| `GET` | `/api/projects/:id` | Fetch a project by ID |
| `POST` | `/api/projects` | Create a project (`{ content }` or `{ message }`, optional `name`) and start `codeAgentWorkflow` |
| `GET` | `/api/projects/:projectId/preview` | Compile and return the project's E2B preview HTML |

### Messages (`/api/projects/:projectId/messages` & `/api/messages/:projectId`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/projects/:projectId/messages` | List chronological messages and attached fragments for a project |
| `POST` | `/api/projects/:projectId/messages` | Append a `USER` message (`{ content }` or `{ message }`) and trigger `codeAgentWorkflow` |
| `GET` | `/api/messages/:projectId` | List messages for a project ID |

### Preview (`/api/preview/:projectId`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/preview/:projectId` | Compile the E2B sandbox entrypoint (`src/App.tsx`, etc.) and serve `text/html; charset=utf-8` |

Example project creation request:

```bash
curl -i -X POST http://localhost:5000/api/projects \
  -H "Content-Type: application/json" \
  -d '{"content":"Build a modern calculator app with history panel and keyboard support"}'
```

---

## 🛠️ NPM Scripts

### Root (`package.json`)

```bash
npm run dev          # Run Express server, Temporal worker, and Vite client concurrently
npm run dev:server   # Run Express API in watch mode
npm run dev:worker   # Run Temporal worker in watch mode
npm run dev:client   # Run Vite dev server
npm run dev:all      # Alias for concurrent server + worker + client
npm run start:all    # Run compiled server + Temporal worker concurrently

npm run docker:up    # Start PostgreSQL, Temporal Server, and Temporal UI containers
npm run docker:down  # Stop Docker Compose containers
npm run db:generate  # Run db:generate in server workspace
npm run db:migrate   # Run db:migrate in server workspace
npm run db:studio    # Open Prisma Studio from server workspace
```

### Client (`client/package.json`)

```bash
npm run dev --workspace client      # Start Vite dev server (:5173)
npm run build --workspace client    # Typecheck (tsc -b) and build production bundle
npm run preview --workspace client  # Preview built client bundle
```

### Server (`server/package.json`)

```bash
npm run dev --workspace server            # Start API with tsx watch
npm run dev:worker --workspace server     # Start Temporal worker with tsx watch
npm run build --workspace server          # Compile TypeScript (tsc)
npm run start --workspace server          # Run API once with tsx
npm run temporal:start --workspace server # Run compiled worker from dist/
```

---

## 📂 Project Directory Structure

```text
LovableJs/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/                  # Button, Resizable panels, Skeleton
│   │   │   ├── brand-logo.tsx       # Monogram logo
│   │   │   ├── code-view.tsx        # PrismJS syntax viewer & file breadcrumbs
│   │   │   ├── file-explorer.tsx    # Resizable file tree + mobile file selector
│   │   │   ├── fragment-web.tsx     # Preview toolbar & sandboxed iframe
│   │   │   ├── hint.tsx             # Accessible hover/focus tooltips
│   │   │   ├── message-card.tsx     # User bubbles, assistant messages, result cards
│   │   │   ├── message-form.tsx     # Workspace follow-up prompt composer
│   │   │   ├── message-loading.tsx  # Workflow progress indicator
│   │   │   ├── messages-container.tsx
│   │   │   ├── navbar.tsx           # Fixed home navigation bar
│   │   │   ├── plan-list.tsx        # Structured todo plan renderer
│   │   │   ├── project-form.tsx     # Home prompt composer
│   │   │   ├── project-header.tsx   # Workspace header & appearance menu
│   │   │   ├── project-view.tsx     # Desktop split workspace & mobile tabs
│   │   │   ├── projects-list.tsx    # Recent projects list with states
│   │   │   └── tree-view.tsx        # Recursive folder/file tree
│   │   ├── constants/               # Prompt templates
│   │   ├── hooks/                   # Theme, smart chat scroll, workflow status
│   │   ├── lib/                     # Typed API adapter, plan parser, utilities
│   │   ├── pages/                   # HomePage and ProjectPage
│   │   ├── types/                   # Frontend TypeScript interfaces
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── docker/
│   └── postgres/                    # Postgres initialization SQL for Temporal DBs
├── server/
│   ├── prisma/
│   │   ├── migrations/              # Versioned PostgreSQL migrations
│   │   └── schema.prisma            # Project, Message, and Fragment models
│   ├── scripts/
│   │   └── sandbox-compile-preview.mjs # In-sandbox esbuild + HTML preview script
│   ├── src/
│   │   ├── agents/
│   │   │   ├── builder/             # Builder prompt, runner, and sandbox tools
│   │   │   ├── designer/            # Designer prompt and runner
│   │   │   ├── planner/             # Planner prompt and runner
│   │   │   ├── reviewer/            # Reviewer prompt, runner, and readFiles tool
│   │   │   ├── shared/              # Rules, handoff, LangChain stream helpers, shared tools
│   │   │   └── types.ts
│   │   ├── config/                  # Env loader, constants, Prisma & Temporal config
│   │   ├── controllers/             # Express route handlers
│   │   ├── dtos/                    # Zod request schemas
│   │   ├── lib/                     # LLM wrapper, model selector, plan helpers, E2B sandbox
│   │   ├── middleware/              # Validation, 404, and error handler
│   │   ├── repositories/            # Prisma database queries
│   │   ├── routes/                  # Express routers
│   │   ├── services/                # Business logic & title generation
│   │   ├── temporal/
│   │   │   ├── activities/          # Agent, sandbox, LLM, and persistence activities
│   │   │   ├── workflows/           # codeAgentWorkflow & pingWorkflow
│   │   │   ├── client.ts            # Temporal workflow starter
│   │   │   ├── worker.ts            # Temporal worker entrypoint
│   │   │   └── workflow-types.ts
│   │   ├── utils/                   # ApiError, ApiResponse, retry helper
│   │   └── index.ts                 # Express server entrypoint
│   ├── package.json
│   ├── prisma7.config.ts
│   └── tsconfig.json
├── .env.example
├── docker-compose.yml
├── package.json
└── README.md
```

---

## 🔐 Security and Deployment Notes

- **Untrusted preview isolation:** `FragmentWeb` renders generated apps with `sandbox="allow-scripts allow-forms allow-modals allow-popups"` and omits `allow-same-origin` and `allow-top-navigation`, isolating generated code from the parent app's DOM and storage.
- **XSS-safe syntax highlighting:** `CodeView` tokenizes code via `Prism.tokenize` into React elements rather than injecting raw HTML strings via `dangerouslySetInnerHTML`.
- **Sandbox path containment:** `toSandboxAbsolute` normalizes paths and rejects traversal outside `/home/user/app`, and `sandbox-compile-preview.mjs` validates entry candidates against the sandbox root.
- **Single-user local context:** `LOCAL_USER_ID` (`"local-user-id"`) is currently used in `project.repository.ts` without authentication middleware. Add authentication/session verification before exposing this application to multi-tenant or public traffic.
- **Secrets management:** Never commit `.env` or expose `GEMINI_API_KEY`, `OPENAI_API_KEY`, `E2B_API_KEY`, or `DATABASE_URL` in client-side code or `VITE_*` variables.
- **Error stack traces:** `errorHandler` hides internal error details when `NODE_ENV=production`. Set `NODE_ENV=production` in deployed environments.

---

## 📄 License

`server/package.json` declares the **ISC** license.
